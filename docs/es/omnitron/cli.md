---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Consulta comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía del operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión utilizan Netron RPC a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un daemon en ejecución.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión fuente en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprobar un nodo en ejecución {#check-a-running-node}

Comienza con comprobaciones de solo lectura. Sustituye `edge` por un nombre de la lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Qué quieres saber | Dónde mirar |
| --- | --- |
| ¿Qué código emitió la solicitud? | La versión de la CLI pertenece a la máquina que ejecuta el comando, incluso para una solicitud remota. |
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, owner y guardian. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿La observación es reciente? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del owner antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos sangradas para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está lista la aplicación para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y el release. Un proceso en línea aún puede estar esperando una dependencia. |

Los nodos pares más antiguos pueden omitir una versión o procesos secundarios. Trata `not reported` como evidencia faltante. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y las generaciones de aplicación devueltas.

## Inspeccionar un stack {#inspect-one-stack}

Elige una pregunta e introduce los nombres de `omnitron stack list`. Este generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador. Ejecuta tú mismo el comando resultante contra el controlador correspondiente.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comienza con una instantánea y luego espera dos observaciones saludables de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones. La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto con la evidencia del release, el lanzamiento y la infraestructura. Un cambio de identidad inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta un requisito previo, [inspecciona los cambios planificados](#stack-management) antes de decidir un inicio. Para una transferencia remota, compara la operación con el [registro de despliegue](#trace-a-deployment). También puedes [comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime los indicadores de progreso y el estilo |
| `--version`                               | Imprime la versión de la CLI                           |
| `--help`                                  | Ayuda por comando                                      |

Los comandos que admiten `--json` devuelven un resultado `{ "ok": true, "data": ... }` en stdout; los errores usan `{ "ok": false, "error": ... }` en stderr. La salida legible por máquina es un contrato de acción explícito. Los comandos no compatibles rechazan la opción **antes de cargar o ejecutar su acción**, con salida `2`, código `JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la operación para luego quejarse de su salida. Esto también se aplica a `OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa `JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Su operación puede haberse completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida y vacían stdout y stderr antes de salir, de modo que las exportaciones de registros extensas permanezcan completas al redirigirse por tubería a otro proceso. Comprueba tanto el resultado JSON como el código de estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del daemon** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Actualizaciones locales del runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisión del SO** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Compilaciones y releases del controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisión de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topología** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de la aplicación y vigilancia** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Información y sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalado** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparación del gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Despliegue** | `deploy [project]`, `deploy build` |
| **Infraestructura y entrada** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Copias de seguridad** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso y archivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH y Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones de dependencias de arranque en SQLite privado sin iniciar las aplicaciones. Requiere permisos de administrador, utiliza procesos lectores independientes y acotados, y devuelve los fallos por aplicación mientras conserva los últimos metadatos exitosos. Las lecturas del grafo siguen estando disponibles para los visores. Actualiza después de recompilar aplicaciones o dependencias; inspecciona los tiempos de origen/captura y las advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las declaraciones de un candidato preparado para un stack local de propiedad independiente. El administrador puede capturarlas mientras el release anterior está en ejecución. Consulta [preparación de releases locales](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada. `export` escribe JSON portátil; `draft <project> <stack> <file>` guarda un borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>` acepta ese objetivo. La aceptación no cambia la configuración ejecutable ni ejecuta una migración. Consulta [revisión de topología, permisos y límites](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y `down --steps N` revierte un sufijo. `verify` sale con 2 cuando la integridad es desconocida o no coincide. `up` y `down` directos requieren una instalación independiente. Para un cambio de esquema en un controlador en clúster, usa el flujo de trabajo revisado del esquema del backend. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo de backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> --check` valida un candidato y un artefacto de reversión. Sin `--check`, reemplaza únicamente un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado; puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pasa `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no esté disponible; `--check` nunca otorga control, escribe recibos ni inicia un backend. En el caso de una instalación gestionada de usuario en macOS cuya fuente preparada restaurada publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`, ejecuta `omnitron --json backend recover --certified-source --check` para inspeccionar el registro certificado y `omnitron --json backend recover --certified-source --review <sha256>` para autorizar la continuación de la misma versión sin combinarlo con un argumento de punto de control ni con otros indicadores de recuperación. Pasar `--review` junto con un punto de control posicional se rechaza para que una inspección no pueda ejecutar accidentalmente la recuperación.

`omnitron backend install <sealed-runtime>` copia una versión verificada al almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y activación inconclusa. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; este confirma la selección tras alcanzar la disponibilidad y preserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras mantiene el arranque de gestión independiente para la recuperación. Si una actualización previa dejó al lanzador en una versión anterior, ejecuta `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza de forma atómica el lanzador bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza una activación inconclusa. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto de backend; los inicios y transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar el reinicio de un propietario, instala el candidato y luego ejecuta su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta, así como el alcance de la migración. Puedes ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un trabajador supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los trabajadores inscritos y las instalaciones sin un rol gestionado comprobado comparan ambos registros. Las migraciones de trabajador modificadas requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece compatibilidad con el propietario en vivo. Usa `backend upgrade --check` para esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen de configuración y los intentos exactos de copia de seguridad. La aplicación solo puede cancelar esos intentos propios a través de sus revisiones de diario. El candidato sigue validando el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de copia de seguridad bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o reanuda manteniendo el propietario de ejecución y los procesos de aplicación. La versión de backend existente se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo compartido de migración. Después de una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, verificando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan aplicado exacto para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos ajenas y las transiciones de esquema de nodo local.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Verifica el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; no aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión ordinaria de infraestructura y puede rechazar la operación mientras otra siga sin resolverse.

Usa la CLI del candidato para `backend upgrade --check`. Esta verifica los contratos de ciclo de vida declarados por el propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend las informa.

### Recuperar tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar vivos los procesos de aplicación. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el inicio ordinario rechaza un recibo anómalo del mismo arranque. Conserva la evidencia del fallo y prepara un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios del sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan privado de recuperación. Proporciona todos los PID registrados previos al fallo de aplicaciones, trabajadores y descendientes como una lista separada por comas, incluidos los procesos que no son de Node. El plan vincula los ciclos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando solo escribe registros privados de plan y sellado; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del propietario anterior estén inactivas, ambos servicios configurados detenidos, los grupos de propiedad observados vacíos, cada ciclo de vida registrado desaparecido y los sockets de ejecución ausentes del kernel. Las observaciones desconocidas o incompletas, o los cambios en la configuración, el diario, la sesión de arranque o el plan impiden la recuperación. Solo se puede eliminar un socket de propietario obsoleto comprobado. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no tienen un aislamiento equivalente a cgroup: un proceso ya desacoplado y reasignado a otro proceso padre que nunca fue registrado en esa cohorte no puede descubrirse de forma fiable. Incluye los descendientes registrados de forma independiente y audita el drenaje; no trates una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben completarse con éxito.

La barrera de arranque de macOS usa `kern.bootsessionuuid`, compartido con la inspección del ciclo de vida de los procesos. El texto histórico de `kern.boottime` puede variar mientras el mismo kernel sigue ejecutándose; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita una conciliación explícita incluso cuando su texto difiera. Un plan nuevo vincula el UUID actual mientras preserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para el inicio normal. Las identidades heredadas o malformadas de escritores de registros permanecen sin confirmar mientras su PID esté vivo; los diagnósticos explican la incertidumbre y la recuperación solo continúa una vez que se establece la terminación nativa.

Un propietario de reemplazo compatible consume el acuse de recibo una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node retiene el descriptor de archivo bloqueado después de que finaliza el proceso auxiliar; la terminación del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro de consumo duradero también evita la repetición cuando falla la publicación final del acuse de recibo. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones frente a otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y evidencia nativa nueva. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometas una reversión incondicional al binario anterior después de otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulta [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones de runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación nativa de artefactos. `omnitron runtime update`
se encarga de una transición revisada de la supervisión local, Console y los stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits de ejecución y compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de stacks, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Indicar un digest también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni repetir una operación |
| `omnitron runtime update recover <digest>` | Libera una admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de procesos |
| `omnitron runtime update reserve <directory>` | Registra un espacio de trabajo de compilación temporal bajo el bloqueo de limpieza local antes de compilar |
| `omnitron runtime update discard <directory>` | Libera y elimina un espacio de trabajo de compilación temporal registrado cuando ya no es necesario |

Establece `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progreso delimitados por
saltos de línea en stderr durante `omnitron --json runtime update`. Para un ámbito de
desarrollo sin cambios en un checkout limpio de Omnitron, `pnpm exec xec update local-auto --status`
inspecciona el recibo actual y `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
previsualiza o aplica el siguiente commit calificado mediante `local-sync`.

Para ver el progreso durante una actualización local, ejecuta `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el recibo incluso mientras el demonio está caído o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicita `omnitron --json runtime update status <digest>`.

Ejecuta Xec desde un checkout limpio de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revisa el ámbito devuelto, las condiciones de disponibilidad y las limitaciones de recuperación antes
de aplicarlo. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones listadas. Inspecciona
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya sirve el estado
revisado, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un runtime
verificado para el mismo commit y productor nativo de Node; un checkout modificado requiere
una nueva preparación. En el checkout de desarrollo, también descubre la compilación de
lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo comprimido
ni solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de
recurrir silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba de sistema de archivos
local al proceso de su objetivo verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la marca de tiempo de cambio de cada entrada sin volver a leer los mismos contenidos.
Un archivo, enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un nuevo proceso o una copia distinta verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes a la vez. La instalación vacía los búferes
de hasta 16 archivos regulares a la vez, y luego los directorios después de sus descendientes. Cada
fase espera a su E/S admitida antes de devolver un fallo, y la instalación solo se
publica después de que la verificación y la durabilidad tengan éxito. Estos límites reducen el
trabajo en serie sin cambiar la admisión de copias de seguridad, estado en vivo o reversión.

En compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
recibo de instalación en cuanto se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso independiente reclama el directorio de
compilación temporal. Mantén el mismo `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación y cualquier error. Tras una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. El trabajador comprueba la identidad
del directorio y el bloqueo de compilación antes de la eliminación. El runtime instalado y el recibo
de actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura con respecto al trabajo en ejecución. Su plan nombra los intentos
exactos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar.
Las restauraciones, los resultados desconocidos y las operaciones sin propiedad local confirmada siguen
bloqueando la admisión; nunca se tratan como una cancelación exitosa.

La salud de la aplicación preparada sigue siendo el mínimo de aceptación durante toda la verificación
final. En `apply`, se rechaza una salud peor antes de la admisión o de los cambios de proceso;
el plan revisado no se reemplaza por una línea base más débil. La mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de la aplicación,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Las vistas previas de infraestructura de arranque en frío validan las generaciones retenidas de
gateway del checkout del proyecto y etiquetan los rechazos con códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), de modo que un servicio par con problemas de salud o sin verificar
se informa de forma distinta al propio gateway.
Esto no hace que una rotación de workers sea compatible con un plan anterior. Consulta
[límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. La comparación de su
intención de reinicio excluye únicamente las marcas de tiempo `loadedAt` del proyecto, por lo que recargar
definiciones idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa roles, aplicaciones, salud, observadores de origen, definiciones de
lanzamiento retenidas, Console y contenedores nativos bajo un único plazo límite de 15 minutos.
Una observación explícitamente pendiente de inicio o disponibilidad puede estabilizarse dentro de ese
margen. Una intención modificada o una propiedad ajena provoca el rechazo inmediato. Una lectura perdida o
una observación expirada registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspecciona el recibo y reconcilia el estado completo en
servicio, o solicita la recuperación; ninguna de las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID informado. El mismo motivo aparece en
`receipt.error` cuando inspeccionas la actualización sin conexión. Una observación `console`
puede identificar una publicación de Console pendiente. Una observación `applications` puede
nombrar la aplicación que espera una nueva generación de procesos.

Al aplicar el digest revisado, primero se registra `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras la Console actual y las aplicaciones están en servicio. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El recibo registra cuándo
comenzó y terminó la asignación en `consoleAllocation.target`. Una vez que la Console
anterior libera su dirección, el controlador inicia ese mismo contenedor y lee
su sello de compilación por HTTP. Una respuesta perdida de Docker se reconcilia con el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original sigue poseyendo el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y detiene el inicio de la aplicación. El mismo error puede bloquear la recuperación
en esta compilación. Inspecciona el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida por HTTP antes de programar
la recuperación asistida por el operador. Conserva el contenedor existente y su configuración
hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor mantiene el
nombre público tras el apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a comprobar una asignación
lista conserva el momento en que estuvo lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos sin terminar
listados en el plan. Un intento que ya terminó se observa sin
repetirlo. A continuación, el controlador
exige un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo recibo de
actualización nativo antes de restaurar las programaciones y admitir efectos de copias de seguridad. Las programaciones
guardadas se reanudan después de persistir `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras está retenida, un único observador con ámbito vuelve a comprobar el
recibo tras un segundo. Nunca limpia reclamaciones de copias de seguridad desconocidas ni reescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación
perdida deja `draining` en el recibo. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque revisado de stacks, a menos que cada stack
ya cuente con la revisión exacta guardada de preservación de infraestructura. Instalar un nuevo
candidato no añade esta capacidad al runtime anterior. Para una instalación más
antigua, comprueba primero una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, vuelve a preparar `local-sync`.
El paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión del propietario.
Consulta [traspaso de backend](./backend-handoff.md) para conocer su ámbito y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una instantánea
verificada del sistema de archivos (`RuntimeArtifact`). Una instantánea modificada invalida la
prueba; no constituye una autorización duradera para ejecutar ni activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona el stack de destino. Haz coincidir el ID de lanzamiento y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Verifica el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida en privado. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` utiliza la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado sobre esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` genera una definición vinculada al lanzamiento de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revisa sus bloqueos antes de detener cualquier cosa. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La reconciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarte si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release` original, el resumen `--manifest` y el `--node-id`. Esto comprueba las aplicaciones en ejecución sin iniciar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` muestra una vista previa de las aplicaciones omitidas tras el fallo de un requisito previo. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector calificado. El comando correspondiente de administrador en Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica la evidencia del host y del reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador inactivo y su concesión (lease). Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente `omnitron.config.ts` en el directorio de trabajo actual o en cualquier directorio superior.

| Opción                       | Efecto                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                                          |
| `-p, --project <name>`       | Nombre inicial del proyecto (por defecto: detección automática desde CWD)       |
| `-f, --foreground`           | Ejecuta el daemon adjunto a la terminal o al supervisor                        |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker                           |
| `--no-watch`                 | Desactiva la observación de archivos en todo el daemon                         |
| `--master`                   | Primera ejecución: configura como maestro en un clúster                        |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección opcional del maestro      |
| `--webapp` / `--no-webapp`   | Activa o desactiva el inicio automático de la interfaz de consola              |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y finaliza sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon: detiene de forma controlada cada proyecto gestionado, stack y contenedor de infraestructura perteneciente a esta instalación independiente. Admite `--json` global y sale con un código distinto de cero si el apagado falla o no se puede contactar con el daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los trabajos activos y en cola, y el soporte para publicación en almacenamiento compartido. Admite `--json` para compuertas de CI o pipelines.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, restringidos opcionalmente a un `[project]` registrado. Admite `--json` para clientes de agentes o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un único trabajo de compilación por ID, incluidas sus compuertas, progreso y último error. Pasa `--follow` para observar las transiciones de fase hasta que el trabajo se estabilice; admite `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por ID sin perturbar las ranuras ocupadas por otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para un stack local o remoto utilizando el mismo método de solo lectura que el diálogo de despliegue de la Consola. Admite `--json` y sale con un código distinto de cero en caso de rechazo.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación en el mismo propietario y con contenedores conservados |
| `--prepared <digest>` | Vuelve a comprobar una fuente de reemplazo preparada exacta |
| `--recovery-release <id>` | Revisa un lanzamiento de retorno calificado para escrituras en el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de calificación nativa para el lanzamiento de recuperación |
| `--recovery-probe <commit>` | Commit completo de Git de la sonda de recuperación de aplicación calificada |
| `--first-write` | Inspecciona las aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. El código de salida `0` significa accesible; un valor distinto de cero significa que el daemon está caído o inaccesible. Admite `--json`.

### `omnitron kill` {#omnitron-kill}

Termina a la fuerza el proceso local del daemon cuando `omnitron down` no responde. No realiza un drenaje controlado de las aplicaciones; inspecciona los procesos en ejecución y los recibos del propietario después.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente, el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su fallo puede interrumpirlas. La supervisión del sistema operativo y la supervisión de las aplicaciones tienen responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere un backend y un propietario detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes de propietario/backend sin detener los procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par dedicado de systemd. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué reporta |

La preparación asigna por defecto ambos roles al entorno de ejecución sellado seleccionado. `--owner-runtime` selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala con el mismo hash del propietario, el hash del backend seleccionado y el alcance del servicio después del apagado revisado. Repite `service install --prepare` mientras esté detenido para revisar diferentes roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de ejecución, alcance y servicios nativos; su entorno privado validado se conserva exactamente, incluidos los secretos ausentes del shell actual. Los registros guardados no válidos rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de operación del entorno de ejecución y requiere procesos detenidos y servicios nativos inactivos; la ausencia de un PID por sí sola no es suficiente. No detiene servicios, no elige una alternativa ni actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend utilizan `backend upgrade` y conservan el propietario actual.

| Plataforma | Alcance (`--scope user\|system`) | Qué se escribe |
| ---------- | -------------------------------- | -------------- |
| macOS | `user` (por defecto para maestro) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |
| Linux | `system` (por defecto para esclavo) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |

**Los reinicios ocurren solo ante fallos**, por lo que `up` y `down` conservan su significado habitual. Un `omnitron down` controlado termina con código 0 y permanece apagado; un fallo inesperado o un `SIGKILL` termina de forma anómala y se reinicia automáticamente (`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure` en systemd). Instalar el servicio no te quita el uso de `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que `omnitron up` bifurca —una única ruta de código del daemon con dos lanzadores— y ese punto de entrada mantiene una guarda de PID de instancia única, por lo que ambos nunca pueden enlazarse simultáneamente.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, al iniciar o reiniciar una aplicación de origen se
actualizan sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquetes reparada se
vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC
informan éxito solo para aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o
en curso antes de reintentar.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm del espacio de trabajo consumidor y el lockfile de distribución |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de las aplicaciones locales observadas; `--reuse-only <digest>` reutiliza una compilación verificada sin volver a compilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido sobre la infraestructura revisada y continúa observando. Añade `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>]` | Verifica las importaciones y muestra el origen activo. Para un stack, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. Admite `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Comprueba si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omite `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento del SDK registrado frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y conserva el intento incierto anterior en el historial. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura o prepara una transición revisada de un SDK de registro congelado con artefactos de reversión explícitos |
| `omnitron sdk vendored` | Restaura los archivos comprimidos del SDK incluidos en el repositorio y verifica la integridad de su lockfile, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes del SDK retenidos y los enlaces de dependencias sin volver a compilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y aplicaciones
de origen detenidas. Con `--stack`, también comprueba el stack local indicado. Se
niega a sobrescribir ediciones no relacionadas o salidas cuya propiedad no se registró
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces;
no reinicia las aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status`
y el estado revisado del stack antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de compilación de Turbo,
el productor nativo de Node y los resúmenes criptográficos de salida. Informa una compilación actualizada solo
cuando coinciden con el punto de control de compilación guardado. Fuentes o dependencias modificadas, una
compilación incompleta o un punto de control anterior requieren `sdk dev` para volver a compilar; la inspección
nunca instala, compila ni reinicia aplicaciones.

Para un stack que ejecuta una instalación confirmada de SDK de registro, `sdk status --stack`
también verifica nuevas generaciones de aplicaciones producidas por una cadena de actualizaciones
de entorno de ejecución `local-sync` aceptadas (usando la línea base de solo lectura `registrySdk`
adjuntada por `runtime update prepare` cuando un `registeredPath` enlazado se resuelve a
su `root` físico y las generaciones en servicio, el ID de propietario, el ID de detención retenido y el
inventario coinciden entre prepare, admit, restore y accept). `registrySdk` es
evidencia de línea base únicamente para `sdk status --stack`: nunca muta los recibos de
instalación ni autoriza la selección, recuperación, conciliación o migración del SDK, y
no puede emitirse por un plan abortado, una reversión, una detención/inicio simple,
`preservationRenewal` o un checkout cambiado. Durante la retención del SDK, las líneas de progreso
informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo una vez
cada 2 segundos (y una vez en `verify`).

La observación del SDK usa Xec Loader para supervisar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no admitidas o sin límites producen un error explícito. Se detectan los guardados atómicos, se fusionan los cambios y las ediciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no activan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa se estabilice.
Consulta [desarrollo local del SDK y despliegues de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con muchos stacks con nombre. Registra el repositorio
una vez; las configuraciones de subdirectorios aportan stacks a ese propietario. Consulta
[proyectos y stacks](./projects.md) para la composición y consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una vez |
| `omnitron project configuration list <project>` | Lista las fuentes de configuración propiedad del proyecto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origen; el parámetro opcional `--registration` conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura una fuente importada como un registro independiente sin reiniciar las aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite `--json` global |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Elimina el registro (no borra archivos) |
| `omnitron project scan` | Analiza los arranques de aplicaciones e informa sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores típicos:
`dev`, `staging`, `prod`). Los stacks acotan los despliegues y la
infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crear un nuevo stack (`-t, --type local\|remote\|cluster`, valor predeterminado `local`; `-a, --apps` nombres separados por comas o `all`, valor predeterminado `all`) |
| `omnitron stack delete <project> <stack>` | Eliminar un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Estado por aplicación dentro del stack (y espera opcional de confirmación de despliegue remoto) |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluyendo su ID de operación y cualquier ID de release |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Vista previa de administrador o confirmación de [observaciones de contenedores preservados](#revalidate-local). Deja las aplicaciones detenidas o en ejecución según se encuentren. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Vista previa de administrador o confirmación de una [recarga de Lua del gateway local](#reload-local-gateway) en un stack local en ejecución basado en árbol de trabajo con contenedores preservados (`--revalidate` realiza la comprobación tras un reinicio de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisar un cambio del gateway local tras un inicio en frío sin lanzar aplicaciones.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtener un release faltante desde el almacén configurado, comprobar la admisión del destino y preparar los archivos en un stack local o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Iniciar el stack. Un release explícito se convierte en la selección local duradera. Los inicios posteriores lo reutilizan. |
| `omnitron stack start <project> <stack> --working-tree` | Iniciar un stack local detenido desde su origen registrado y limpiar su selección de release. Los stacks de solo release rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanudar el release retenido en los nodos de una parada de clúster confirmada. Los resultados parciales y no confirmados finalizan con código distinto de cero. Inspecciona cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeccionar cada destino con `--dry-run`. El comportamiento predeterminado detiene las aplicaciones y los contenedores, conservando los volúmenes. Añade `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y la propiedad. Usa el mismo modo y resumen para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Mostrar detalles del runtime (contenedores, puertos) |

Una parada de mantenimiento solo para aplicaciones también desactiva la reanudación automática de aplicaciones
y preserva el release seleccionado. Un reinicio del backend o del propietario no vuelve a iniciarlo;
utiliza un `stack start` explícito. Ambos modos de parada comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no puede
confirmar la retención bloquea la preparación en lugar de recibir una alternativa destructiva.
Consulta [paradas de stack confirmadas](./projects.md#confirmed-stack-stops).

### Tras un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
ha cambiado, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación retenida y una aprobación de inicio con preservación existente.

```bash
omnitron --json stack revalidate sample dev
```

Compara el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspecciona `data.launch` antes de decidir si confirmas.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| No se puede reproducir el lanzamiento anterior a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pasa el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto vuelve a inspeccionar los
contenedores. Un contenedor de reemplazo o un cambio de propietario, configuración
o enlace de entrada bloquea la confirmación. Ninguno de los dos pasos inicia aplicaciones,
aprovisiona contenedores, selecciona un release ni ejecuta migraciones.

### Recargar un módulo Lua del gateway local {#reload-local-gateway}

En un stack local en ejecución basado en árbol de trabajo, con propiedad independiente y un contenedor
de gateway preservado, un administrador puede revisar y recargar un único archivo
`lua/*.lua` existente (modo `0644`) modificado entre dos commits de Git distintos
de 40 caracteres sin detener las aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde los objetos locales de Git, verifica que HEAD, el índice de Git
y los archivos montados en vivo coincidan con `--to`, valida los cuatro montajes de solo lectura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga confirmada previamente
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
espera a los trabajadores de reemplazo bajo el mismo proceso maestro y renueva la aprobación
de inicio guardada solo cuando `launch` es `renew`. Si se pierde el acuse de recibo RPC
durante la confirmación, la CLI finaliza con código distinto de cero con `outcome: "unknown"` y no
reintenta automáticamente; inspecciona el stack y vuelve a generar la vista previa antes de realizar otra acción.

Para un stack local deshabilitado, usa `--retained-stop <uuid>` con la parada `--keep-infrastructure` completada actual (una parada fría del gateway en la que no hay ningún monitor de infraestructura activo en ejecución establece `coldGateway: true` en `stack stop --keep-infrastructure --dry-run` y requiere una confirmación de inventario independiente además de un `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` y `--retained-stop` son mutuamente excluyentes, y `--retained-stop` debe ser un UUID v4 en minúsculas. Comprueba cada ID de contenedor retenido, hora de inicio y hash de Lua. Mantén los mismos commits y el mismo UUID de parada al añadir `--review <digest>`. La vista previa y la confirmación informan `savedStart: null` y `launch: "separate-review-required"`. Las aplicaciones permanecen detenidas. El recibo del gateway no autoriza un SDK, copia de seguridad ni migración de base de datos.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para un release retenido, inspecciona el inicio con preservación antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la parada revisada, usa el resumen devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión del release y la evidencia nativa de la infraestructura.
Omite el aprovisionamiento, la configuración inicial, las migraciones, las cargas estáticas y el aprovisionamiento
del entorno; cualquier discrepancia rechaza el inicio. Un cambio en el runtime o en la ruta instalada
puede invalidar el resumen anterior, lo que requeriría una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación. Un inicio
normal o un inicio automático no pueden reemplazarla silenciosamente por una reconciliación. El uso explícito de
`--infrastructure reconcile` es una operación de aprovisionamiento, configuración inicial y
migración revisada por separado. Consulta [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer el límite de responsabilidad.

Antes de un primer inicio o después de cambiar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. El JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` significa que las comprobaciones de requisitos previos pasaron, posiblemente con
creaciones o descargas planificadas; `1` significa que se encontraron bloqueos; `2` significa que la evidencia está incompleta
o que la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones de base de datos
ni el inicio de las aplicaciones. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de los contenedores, cambios de especificación,
estado de salud, disponibilidad de imágenes y volúmenes con nombre, montajes bind y conflictos de puertos en el host.
Las comprobaciones de hosts de destino remotos siguen siendo explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración cargada
por el daemon; recárgala después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturar declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Leer la configuración pública del host y los resúmenes de unidades para el release y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestiguar una configuración privada instalada y autorizar una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalar las configuraciones de host revisadas usando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprobar las subdirecciones emitidas de la mainnet de Monero frente a una cartera usando huellas digitales con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisar el release y el destinatario de un stack detenido. Pasar el resumen devuelto a `--review` registra esa ubicación (confirma los lanzamientos con `stack confirm-start --journal-run <ids...>`). |

Una decisión de ubicación identifica el destino. Verifica el estado de salud del runtime y los datos de la aplicación después del lanzamiento. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de las aplicaciones {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro, `omnitron watch suspend <app>` para pausarla mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro para futuros cambios.

Estos comandos aceptan un argumento `[app]`. Sin una aplicación,
operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` emiten solo salida de texto y rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación por nombre a través del daemon en ejecución. Un inicio a nivel de flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recarga una aplicación supervisada por nombre un proceso hijo a la vez. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre completo de aplicación como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de una recarga del proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, `start` y `restart` aceptan una declaración de su proyecto y stack correspondientes. Si un inicio por nombre no puede comunicarse con el daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Confirma siempre el estado observado de la aplicación con `omnitron list --json` después de un mensaje de daemon no disponible o una conexión interrumpida en lugar de reintentar a ciegas. Usa `omnitron down` para apagar explícitamente el daemon.

Un `stop` por nombre controla el grupo de procesos actual; **no** persiste una
exclusión de aplicación en un stack habilitado. Un inicio de stack posterior o una recuperación en el arranque
puede volver a iniciar esa aplicación. No uses un recibo de detención exitoso como
garantía de que un puerto o una identidad de carga de trabajo permanezcan disponibles para un reemplazo.
`stack stop` registra una intención duradera para **todo el stack**; no sustituye
la exclusión de una aplicación mientras sus aplicaciones hermanas permanecen activas. El
[contrato de propietario con alcance](./backend-handoff.md#owner-compatibility) proporciona la
barrera de más bajo nivel, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por proceso de topología |
| `omnitron status` | Resumen general del daemon (aplicaciones, tiempo activo, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para el registro. |

Cancelar el aviso de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con el estado `130`. El reemplazo no interactivo requiere `--force`. Desde Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para un nuevo [proyecto inicial](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas secundarias de `omnitron list`.** Cada fila con sangría corresponde a
una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan
algo que un solo número no puede mostrar.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios
procesos y la fila imprime uno de sus PID, por lo que también muestra
su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha
desviado de lo que declara la topología, se muestra como `×1/2` en
amarillo; `doctor` informa la misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada contabiliza los reinicios de esa fila.
El supervisor mantiene un recuento de reinicios por cada proceso hijo, y un pool no es un
hijo del supervisor, por lo que para una fila de pool la respuesta honesta es que no
se realiza seguimiento. `0` haría que "nunca se reinició" y "no contabilizado"
parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID imprime la fila —
no el de la aplicación. Un proceso hijo que se reinició hace una hora dentro de una aplicación que
lleva una semana activa mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que **System** de Console. Un nodo con nombre se consulta a través de la malla autenticada. La salida JSON incluye el objetivo, los tiempos de recolección, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver los fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, que todas las aplicaciones reportadas estén en línea y que no falten infraestructura ni nodos. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado en el transporte deja el resultado sin confirmar. Inspecciona el stack y el historial de despliegues antes de repetir la solicitud.

## Monitorización {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián del backend. Consulta [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros en tiempo real. Omite `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra mediante una expresión regular sobre el mensaje |
| `--file` | Lee desde archivos de registro (alternativa automática cuando el daemon está desconectado) |
| `--node <name-or-id>` | Lee registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Usa el identificador completo de la aplicación para diagnósticos en producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o prefijo de ID único a través del registro y utiliza
el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file`
son mutuamente excluyentes. Omite `--node` para la máquina local. La salida JSON registra
el origen y el nodo; un resultado vacío no demuestra que no haya ocurrido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel interactivo de terminal que muestra en vivo el estado por proceso, CPU, memoria RSS
y recuento de reinicios. Pulsa `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del daemon y de la aplicación a partir de los indicadores de `titan-health`.
Omite `[app]` para obtener el resumen completo del daemon; admite `--json` y finaliza con un código distinto de cero
cuando el estado general es degradado o no saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de la CPU actual, memoria, latencia, contadores RPC y confirmación del almacenamiento
de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspecciona las esperas agregadas y los contadores de tablas usando el perfil local de PostgreSQL del plano de control |

### `omnitron telemetry reset` {#telemetry-reset}

Los administradores pueden restablecer las métricas y los registros operativos por separado en la CLI o en Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Los administradores pueden previsualizar el tamaño del historial seleccionado con `--dry-run` (opción predeterminada). `--scope` acepta `metrics`, `logs` o `both`. `--review` y `--receipt` requieren un UUID v4 en minúsculas y no pueden combinarse entre sí ni con `--dry-run`; se rechazan los indicadores `--scope`, `--review` o `--receipt` duplicados y los argumentos posicionales excedentes. Un restablecimiento elimina permanentemente ese historial para todas las aplicaciones en la base de datos PostgreSQL del controlador (`public.metrics_samples` y/o `public.logs`), incluidas las copias sincronizadas. Los registros de auditoría, recibos de sincronización, archivos de registro, copias de seguridad y bases de datos remotas permanecen intactos. Después del restablecimiento pueden aparecer entradas en cola o nuevas.

Confirma una vez con `--review <uuid>` en la misma sesión y alcance dentro de dos minutos. Los fallos de validación previos al inicio informan `outcome: "not-started"`. Si se pierde la respuesta de confirmación, la CLI finaliza con estado `1` y devuelve `{ scope, outcome: "unknown", receiptCommand }`; inspecciona `--receipt <uuid>` con el mismo alcance en lugar de repetir el restablecimiento.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud reportada por la aplicación, la disponibilidad declarada (readiness) y la disponibilidad HTTP/TCP.
Un proceso activo o un HTTP 200 no pueden anular una comprobación de aplicación fallida. Sin nombre de
aplicación, incluye todas las aplicaciones locales y la infraestructura de stack declarada.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto
el modo legible por humanos como el modo JSON finalizan con el estado 1 cuando alguna comprobación está degradada o no saludable;
la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Explora contenedores Docker locales y hosts SSH registrados mediante
`OmnitronDiscovery.scanAll` para detectar procesos y contenedores gestionados por Omnitron
que aún no están registrados en el registro. Útil al adoptar una flota existente.

## Escalado {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del
proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar.
El recuento debe ser un entero seguro positivo. Un pool fijo acepta desde 1 hasta su
`maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado).
Un pool automático conserva su tamaño inicial declarado como mínimo y usa su
máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto modifica la pertenencia en tiempo de ejecución hasta el reinicio. No reescribe la configuración
de la aplicación; el reinicio restaura el tamaño declarado y el escalado automático permanece
activo. El resultado informa el recuento observado del pool seleccionado. Para los agentes,
`omnitron --json scale <app> <count> --process <name>` devuelve la solicitud,
la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota el tiempo de espera o
su resultado es desconocido, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud
sin modificar la aplicación. Actualizar únicamente el backend no añade esta
capacidad a un propietario en ejecución.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una pasada por toda la instalación que reporta los problemas junto con la
evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del daemon,
porque un daemon cuyo esquema ha desaparecido sigue respondiendo a las
llamadas RPC perfectamente bien.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que
proviene, por lo que esta tabla corresponde a la misma lista que utiliza la salida:

| Área | Qué analiza |
| ---- | ----------- |
| `daemon` | Si responde, qué tan rápido lo hace, si se reinició recientemente y si está agregando métricas |
| `app` | Las aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de RAID o NVMe en Linux. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, su estado de salud, sus puertos publicados y contenedores desvinculados del stack |
| `db` | Accesibilidad, las tablas que necesita el daemon, migraciones pendientes y tamaño o fragmentación de las tablas `public.logs` y `public.metrics_samples` (incluida la antigüedad de la fila más vieja y orientación para previsualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Fuentes más recientes que su salida de compilación, fuentes nunca compiladas y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si la consola se está sirviendo y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición dominante cuando ningún mensaje único lo hace; líneas almacenadas dos veces; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede activarse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible desde fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, para que una brecha nunca pase desapercibida |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`,
por lo que funciona como puerta de validación en CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede
ejecutarse se reporta por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra consigo cinco comprobaciones y un
daemon que no responde arrastra siete. Sin esa sección, una brecha
silenciosa y un resultado limpio se imprimen de forma idéntica, pero apuntan al
operador en direcciones opuestas.

En `--json`, la misma distinción se representa mediante dos campos:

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

`ok` significa «no se encontró nada»; `complete` significa «se revisó
todo». Una puerta de validación que solo lee `ok` no puede distinguir una
instalación saludable de una no examinada.

Los hallazgos llevan un `id` estable — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, etc. Una entrada `skipped` indica el
identificador bajo el cual habría reportado su comprobación, o `prefix.*`
cuando una comprobación reporta varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo: el daemon se
niega a iniciarse con una configuración que no puede cargar, en lugar de
arrancar sin aplicaciones, por lo que este hallazgo es lo que le habría
indicado un `omnitron up` fallido en el directorio de ese proyecto. La
comprobación lee los archivos en lugar de consultar al daemon, porque un
daemon que mantiene una configuración cargada horas atrás no puede saber si el
archivo se ha editado desde entonces.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico profundo para una aplicación: servicios expuestos, desglose de
memoria y solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderizar el grafo de dependencias de DI en vivo en lugar de memoria/servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (predeterminado `mermaid`) |
| `--focus <token>` | Restringir el grafo a un token y su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (predeterminado `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando tienen apariencia de JSON; de lo
contrario, se tratan como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras fusionar
las anulaciones de proyecto, stack y por aplicación) con los valores secretos
redactados de forma predeterminada. Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Mostrar los valores secretos en texto claro (solo `admin`; llama a `OmnitronDaemon.revealEnv` y registra una entrada en la pista de auditoría) |

## Daemons remotos {#remote-daemons}

Utilice las mismas [comprobaciones de roles y procesos](#check-a-running-node) para los nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registrar un remoto (puerto predeterminado `9700`) |
| `omnitron remote remove <alias>` | Anular el registro |
| `omnitron remote list` | Listar los remotos registrados |
| `omnitron remote status <alias>` | Inspeccionar los roles en ejecución, las observaciones del propietario y los procesos de aplicación |

## Operaciones de flota {#fleet-operations}

Agregación en todos los remotos (y el daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |

Para un sistema Linux registrado, siga [entrega y transición](./cluster.md#linux-system-delivery).
Para los activos de aplicaciones, consulte [preparación y publicación de gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, vigencia del arrendamiento, época y operaciones delimitadas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Liberar el arrendamiento actual como administrador |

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
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializar o rotar de forma atómica `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de un secreto JSON de bóveda `{ "user", "password" }` para [comprobaciones de salud JSON-RPC acotadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se conecta al controlador local activo seleccionado,
realiza una lectura de la bóveda, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`)
y los tokens de credenciales ASCII imprimibles (rechazando `"`, `#`, `\` y `:`
en `user`), serializa los escritores concurrentes mediante un directorio de
preparación `.{name}.pending` con permisos `0700`, aplica `fsync` al archivo y
al directorio padre y renombra `health.netrc` de forma atómica en su ubicación
final. Rechaza enlaces simbólicos, enlaces duros, archivos no gestionados,
modos o UID incorrectos o un tamaño superior a 4096 bytes; un escritor
interrumpido deja `.{name}.pending` bloqueando nuevas sincronizaciones hasta que
el operador verifique su finalización y limpie el directorio de preparación.
Monte el directorio padre en modo de solo lectura dentro del contenedor en lugar
de enlazar el archivo directamente.

El daemon almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un daemon en
ejecución es el propietario de las escrituras en la bóveda. Una escritura RPC
rechazada nunca recurre a modificar sus archivos.

Omita el valor para introducirlo sin eco en una terminal o suminístrelo desde
una fuente segura por stdin. La entrada está limitada a 64 KiB; se elimina un
LF o CRLF final. Se rechazan las entradas vacías y las fuentes conflictivas
entre argumentos posicionales y `--stdin`. Los valores posicionales siguen
siendo compatibles, pero emiten una advertencia porque el historial del shell y
los argumentos de proceso pueden exponerlos. `secret get` imprime
deliberadamente el valor; utilícelo únicamente cuando desee obtener esa salida.

Mantenga las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias
restringen qué aplicación recibe el valor. No incluya credenciales en archivos
fuente, paquetes de frontend ni argumentos de comandos. El cifrado en reposo no
elimina la necesidad de proteger la frase de contraseña de la bóveda, las copias
de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración
a través del canal stdin SSH de Xec, en lugar de incrustar credenciales en
argumentos de comandos. El arrendamiento de despliegue existente sigue
delimitando esas operaciones. La configuración del nodo se materializa en
archivos privados (0600) para que las aplicaciones puedan reiniciarse de forma
independiente del controlador; un administrador de ese host puede leerlos. La
salida de las migraciones utiliza el redactor común de diagnóstico, pero las
aplicaciones deben evitar de igual modo imprimir valores secretos por sí mismas.
Las migraciones fallidas o interrumpidas no se reintentan automáticamente:
inspeccione su registro antes de decidir si ejecutarlas de nuevo.

## Despliegue {#deployment}

### Despliegue de proyecto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ejecuta o bien un pipeline de despliegue registrado
de un solo paso (verificado frente a `OMNITRON_DEPLOYMENT_TARGET` — véase
[Verificar un recibo de despliegue](./releases.md#deployment-target)), o bien un
reemplazo nativo e inmutable de release revisado:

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
anterior utiliza el mismo flujo de trabajo revisado con el identificador
anterior. Para un stack local, consulte [Fijar un stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` y `omnitron rollback` son rechazos conservados:
finalizan con un código distinto de cero sin modificar aplicaciones porque su
antigua ruta por aplicación no podía ni instalar una versión solicitada ni
restaurar un artefacto anterior. Las mutaciones RPC correspondientes también
rechazan la operación antes de realizar cambios en la base de datos o en los
procesos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin enviarlo ni iniciarlo. Para compilar una
release con commits de origen, manifiestos y puertas de validación, utilice
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de los servicios ocultos de Tor para cada
contenedor Tor en esta máquina, o filtra a un único `[project]` y `[stack]`.
Admite el indicador global `--json`.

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
| `omnitron infra up` | Aprovisiona e inicia todos los servicios de infraestructura |
| `omnitron infra down` | Elimina los contenedores pertenecientes a la configuración independiente actual y conserva sus volúmenes. La opción heredada `--volumes` se rechaza. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecciona este host, o resuelve un stack registrado y muestra sus contenedores locales o las observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Consulta los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la shell de PostgreSQL del stack local o ejecuta SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la shell de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisa (`--dry-run`), ejecuta (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspecciona (`--status`) migraciones a través del propietario registrado del stack (`OmnitronProject`). Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulta [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrea los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utiliza el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo de ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización con Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida una definición JSON y su grafo de dependencias sin conexión |
| `omnitron pipeline list` | Lista todos los pipelines |
| `omnitron pipeline show <id>` | Inspecciona una definición y su revisión actual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definición JSON o reemplaza su revisión aprobada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste una solicitud revisada estable sin ejecutarla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reclama e inicia una solicitud preparada una sola vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continúa un punto de control revisado sin repetir el trabajo ya completado |
| `omnitron pipeline reconcile <runId>` | Inspecciona los recibos de lanzamiento remotos sin despachar nuevo trabajo |
| `omnitron pipeline run <id> [--params-file <file>]` | Lee la revisión actual y la envía para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecciona pasos, intentos, estado, salida retenida y la verificación opcional de recibos de shell |
| `omnitron pipeline cancel <runId>` | Solicita la cancelación y espera a que finalice la ejecución propia |

Todos los métodos RPC de pipeline requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulta [Automatización con Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Realiza una copia de seguridad de una base de datos, o de cada base de datos de stack aprovisionada localmente si no se indica ningún argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de un stack |
| `omnitron backup full` | Recorre las bases de datos de stack, los buckets de MinIO declarados, las claves Tor y el estado del daemon en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, stack, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, `all` para todas las bases de datos o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configure una
[exclusión de base de datos programada](./configuration.md#scheduled-database-exclusions)
en el daemon propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copia de seguridad manual. Su salida JSON incluye
`scheduledDatabaseExclusions` cargado y `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Use el proyecto y el stack explícitos para las copias de seguridad de recursos. La infraestructura retenida
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El daemon verifica
la propiedad del contenedor y usa su ID inmutable. El índice del archivo registra el
proyecto, el stack y el bucket; una restauración rechaza un origen no disponible en lugar de
elegir otro stack. Los archivos heredados sin metadatos de origen requieren exactamente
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
de los `buckets` declarados del stack. La captura explícita de artefactos puede nombrar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos fluye por el pipeline compartido de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en
los argumentos de comandos del host. Una instantánea se publica solo después de la transferencia y la validación
del archivo. Los cambios de inventario durante la copia, los nombres de objeto no admitidos y los nombres
que colisionan en un sistema de archivos portable provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones S3, las políticas,
los metadatos de objeto ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Detenga los escritores cuando se requiera coherencia de la aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilie el destino antes de reanudar los escritores.

Los volcados de base de datos usan un archivo de preparación privado y una única fecha límite para el proceso local,
la compresión, las escrituras de archivo y la publicación. El presupuesto de transferencia de base de datos predeterminado es de
30 minutos por volcado o restauración. Configúrelo en cada daemon, como se describe en
[la política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
nombra el archivo y la incertidumbre. Inspeccione esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite confirme de forma duradera
la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o
una eliminación de archivo fallida conserva el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un estado de salida
de CLI distinto de cero. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen la falta de datos de diagnóstico de un índice vacío y siguen
mostrando los stacks sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada fallida anteriormente
permanece como advertencia en una consulta de estado que por lo demás es exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de base de datos junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos de inicio personales de `psql` y se detienen en el primer error SQL.
Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantenga detenidos los escritores e
inspeccione el destino antes de decidir si restaurar de nuevo o recuperar
de otra manera.

Que un cliente Docker local finalice no demuestra que su comando dentro del contenedor se haya
detenido. El pipeline informa la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este daemon;
las transferencias S3 y los archivos Tor tienen límites independientes. Las anulaciones por base de datos y
la terminación verificada de ejecuciones dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operación
`OmnitronBackups` existente. Usan los mismos recibos que el controlador;
no hay un registro de trabajos de CLI separado.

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
un archivo incompleto ni inventa un ID de contenedor cuando no se confirmó su creación.

En un backend compilado con `982499fb`, una transferencia de base de datos vencida lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lea su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución terminó. Un recibo `unknown` significa que la fecha límite
transcurrió y la ejecución aún necesita reconciliación. El UUID de operación vincula el
recibo al diagnóstico del daemon con la fase de transferencia y el conteo de bytes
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
revisada en el recibo original. Su estado permanece `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación sin resolver
permanecen intactos. El ID de operación antiguo no puede volver a ejecutarse. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución antigua se detuvo o está ausente.
El controlador rechaza la revisión mientras siga siendo propietario del intento o esté preparando una
transferencia de tiempo de ejecución. `backup operations` sigue mostrando los intentos desconocidos revisados.

Un estado de salida cero confirma únicamente que la revisión se confirmó. Tras una respuesta
interrumpida, inspeccione el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la reconciliación conservan sus propias comprobaciones de resultado.

Para un controlador anterior a este RPC, `--offline` usa el mismo diario de operaciones.
Requiere que todos los servicios gestionados se detengan mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia nativa de proceso, y un tiempo de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepare
la ventana de mantenimiento y la reversión antes de esta ruta; el comando en línea normal
no requiere ningún apagado en un controlador compatible.

Una vez registrada una revisión, la selección de tiempo de ejecución, el reemplazo de backend y la recuperación
rechazan un controlador que no pueda conservar su historial y su restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de aplicación o el
propietario de ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del daemon; no se ejecutan mientras el daemon está detenido.
La captura activa, la restauración y la retención programada bloquean la transferencia de backend. La preparación
pausa la admisión de programaciones, y una transferencia abortada vuelve a habilitar las programaciones persistidas.

Omnitron 0.4.9 también protege las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que la eliminación de archivos grandes no detiene
las RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes siguen siendo independientes. Una eliminación se confirma solo después de que sus archivos y
su entrada de índice se eliminan. En caso de fallo, inspeccione el ID informado antes de reintentar:
es posible que los archivos ya estén ausentes mientras el índice conserva una limpieza sin finalizar.
Listar nunca finaliza esa eliminación de forma implícita.

## Kubernetes {#kubernetes}

| Comando | Efecto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista los pods de Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala un despliegue |

## Nodos (máquinas de infraestructura) {#nodes-infrastructure-machines}

Registra máquinas físicas o virtuales para operaciones de flota y
despliegues remotos. A diferencia de los `remote daemons`, los nodos son destinos SSH
que pueden ejecutar o no un daemon.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta los flags más abajo) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker inscrito. Requiere un administrador. |

Usa `omnitron --json node list` para la automatización de flotas. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene observaciones. El mismo comando funciona con controladores más antiguos.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de node-check pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Clasifica
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que los tiempos de espera de SSH o las salidas mal formadas nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación con clave SSH, el registro de nodos conserva una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Conservar clave almacenada** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una elección explícita de credenciales. Las claves en línea existentes se mueven al almacén de secretos (vault) durante el inicio. Si el vault no está disponible, se conserva la credencial original para su recuperación y el controlador informa la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras de origen
retenidas con PostgreSQL usando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la
transacción de almacenamiento duradero de Titan. El origen acepta la prueba solo después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` toma `1` por defecto y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye conteos, filas de origen sin resolver y un objeto `continuation`.
Reanuda sus valores `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Después de un acuse de recibo fallido, vuelve a intentar con el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo más antiguo sin
entradas no verificadas responde sin realizar operaciones. Para un nodo más antiguo con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta código SSH
silenciosamente. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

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

En `node update`, el secreto pertenece al método de autenticación registrado del nodo a menos que
`--ssh-auth` lo cambie explícitamente. Así, un nodo existente autenticado por clave recibe una frase de paso de clave
sin necesidad de repetir `--ssh-auth key`.

## Webapp (interfaz de Console) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándolo temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el daemon. El inicio usa
el socket de administrador local del daemon activo, sus puertos configurados y su
política de publicación. `status` y `stop` inspeccionan Docker de forma independiente, por lo que un backend
con fallos no impide detener su Console. Una actualización de entorno de ejecución activa y revisada
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales del ciclo de vida utilizan bloqueo nativo de macOS/Linux.

Los cinco comandos admiten el flag global `--json`. La salida de `build` incluye `distPath` y
`durationMs`; la salida del subproceso del compilador se captura. `start` informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; `stop` informa `stopped` y
`autoStart`. Un valor nulo en `autoStart` significa que no existía ninguna configuración de daemon guardada para
actualizar. `open` espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició Console primero.

Los errores del ciclo de vida distinguen entre `outcome: "not-started"` (por ejemplo, el daemon
está ausente), `"unknown"` (la operación del contenedor falló y puede haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero un paso posterior,
como abrir el navegador del sistema, falló). Un resultado `"applied"`
no es una reversión. Inspecciona `omnitron --json webapp status` antes de volver a intentarlo.


## Base de conocimiento (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimiento |
| `omnitron kb status` | Estado de salud y estadísticas del índice de la KB |
| `omnitron kb query <question>` | Prueba una consulta contra la KB |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Éxito |
| `1`  | Fallo general (error de RPC, error de configuración, puerta fallida o bloqueador) |
| `2`  | Daemon no accesible, `JSON_OUTPUT_UNSUPPORTED`, discrepancia de suma de verificación en `migrate verify` o evidencia incompleta en `stack diagnose` / `release status` |
| `3`  | Error de autorización |
| `130` | Interrumpido por `Ctrl+C` (`SIGINT`) |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige a jq para cualquier
  comprobación programable.
- **`omnitron logs my-app -f --grep error`** — acota el seguimiento a un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — observa la
  cadena JSON entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar qué se está
  ejecutando ya evita un doble inicio accidental.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con formato visual; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del entorno de ejecución.
Consulta [Lanzamientos y verificación](./releases.md) para los comandos de compilación, atestación,
transferencia al almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales del stack, la accesibilidad de los
nodos y los conteos de aplicaciones junto a sus últimos despliegues registrados.
`--json` transporta la misma evidencia. El código de salida `2` señala una respuesta incompleta,
incluida una identidad de lanzamiento actual no reportada; no debe tratarse como
"nada desplegado". `release list` y `show` describen artefactos del controlador
e historial de auditoría, no una afirmación de que esos artefactos se estén ejecutando actualmente.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo lectura
de los archivos retenidos de cada stack, el arranque (bootstrap) y la compilación de framework
reportada. No reinicia aplicaciones ni cambia su evidencia de lanzamiento. El SHA-256 del archivo
y el conteo de bytes identifican cada lanzamiento coincidente del catálogo; las modificaciones,
coincidencias ambiguas y backends de nodos no disponibles permanecen visibles. JSON mantiene estos
resultados en `installed`, separados de los recibos de lanzamiento verificados y el historial de auditoría.
Un arranque coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para espectadores (viewers) y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y almacena su contraseña generada en el almacén; `--show` y `--census` la inspeccionan. `--remove` requiere el id de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee el bloqueo de mantenimiento de la pasarela por defecto. `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits, arquitecturas, versiones de Node y digests del catálogo. Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la calificación. `--stage` distribuye las compilaciones del catálogo coincidentes. `--apply` envía el plan después de que cada nodo califique. `--wait` sigue la calificación o activación. Usa `--request-id <uuid>` para envíos idempotentes. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización del backend gestionado revisada en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Comprueba un resultado incierto frente a la evidencia actual del nodo (usa `--superseded-by` al reconciliar frente a un commit sellado más reciente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Retiene grupos de activos estáticos inmutables entre despliegues en un nodo remoto o localmente (`--local`). Consulta [Grupos de activos estáticos inmutables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flujo de trabajo de custodia mediante socket Unix local para la aprobación bilateral Ed25519 + X25519 de enlaces de infraestructura heredados. Consulta [Enlaces de infraestructura retenidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecciona las CLI de proveedores de Agent Studio instaladas localmente y la disponibilidad de los adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta un adaptador de suscripción local a un espacio de trabajo de proyecto o sala de planificación. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto en el almacén sin imprimir su valor. `--bytes` acepta 16–1024, por defecto 32; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves del almacén sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC emparejada y un valor de autenticación para bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona servicios de host remotos sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Se rechazan las claves de configuración de credenciales. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines ambas opciones de cursor. `--limit` acepta 1–500, por defecto 50. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un
censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas
y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la
política del proyecto antes de aplicar la limpieza.

Los recibos de planes de flota exponen las `backupOperations` de cada destino. La CLI y la Console
muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados
permanecen disponibles. Un intento finalizado no necesita cancelación; los intentos activos nuevos
o modificados requieren una nueva revisión. La reversión automática no tiene permiso
para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado recuperar una
activación de paquete a partir de su recibo. Usa el recibo generado por la operación
correspondiente; la recuperación no es un nuevo despliegue ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a los stacks
de aplicaciones. Las operaciones basadas en manifiestos utilizan `expectedGeneration` para comprobaciones
de comparación e intercambio, de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente:

- `omnitron --json infra ingress configure <host.json>` — configuración única e inmutable del proxy del host
- `omnitron --json infra ingress status` — lee las generaciones configuradas y observadas, `ownerRevisions` y `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — comprobación de admisión de solo lectura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparación inmutable + `nginx -t` real (`nativeConfigValidated: true`, devuelve `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicación atómica de enlace simbólico + confirmación por loopback (admite `preparedOwnerRevision` y `takeover` inicial heredado)
- `omnitron --json infra ingress remove <manifest.json>` — elimina un propietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — revierte un propietario usando `fromGeneration`, `expectedGeneration` y `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — revierte un traspaso inicial de origen heredado de secuencia 1 antes de que se una otro inquilino
- `omnitron --json infra ingress recover` — reconcilia un diario de publicación o traspaso interrumpido

Consulta [Ingress público propiedad del host](./infrastructure.md#host-owned-public-ingress) para ver los esquemas de manifiesto y los requisitos previos del traspaso.

Para una ventana de mantenimiento controlada, conserva los dominios, TLS y puertos
reservados del propietario y usa `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta.
Valida y aplica antes de modificar sus servicios o montajes estáticos. HTTPS devuelve
`503`, `Retry-After: 60` y `Cache-Control: no-store`; los demás propietarios mantienen sus
rutas. Conserva la generación anterior y la revisión de propietario de mantenimiento para
`infra ingress restore`. Abre el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad.
Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento
persiste entre reinicios del daemon hasta que se realice una publicación o restauración explícita.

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

Consulta [Acceso a Console](./access.md) para la entrada de contraseñas, paginación de cuentas y cambios atómicos de rol. Consulta [Espacio de trabajo SSH](./terminal.md) para los pins de host verificados de forma independiente, propiedad de sesiones y desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporciona `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o entrada estándar |
| `omnitron access role` | Cambio de rol mediante comparación e intercambio y revocación de sesiones |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en una huella digital de host |
| `omnitron node ssh` | Shell interactiva a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este invocador |
| `omnitron terminal close` | Cierra una terminal propia |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio auditado de archivos de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones verificadas utilizan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulta [Espacio de trabajo de archivos](./files.md) para ver marcas, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado del stack incluye una `stopOperation` durable con confirmación por nodo.
Una respuesta perdida queda sin confirmar y la CLI finaliza con error hasta que cada nodo requerido
acuse recibo de la detención. Consulta [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops)
para ver reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada
  comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
