---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Consulta comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión utilizan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración
se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un
daemon en ejecución.

Usa `omnitron <group> <command> --help` para comprobar las opciones en tu instalación. Esta página sigue la [revisión fuente en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprobar un nodo en ejecución {#check-a-running-node}

Comienza con comprobaciones de solo lectura. Reemplaza `edge` por un nombre de la lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Qué quieres saber | Dónde mirar |
| --- | --- |
| ¿Qué código emitió la solicitud? | La versión de la CLI pertenece a la máquina que ejecuta el comando, incluso para una solicitud remota. |
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, owner y guardian. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿La observación está actualizada? | Revisa **Owner RPC**, la antigüedad de la observación y el epoch del owner antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos con sangría para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está lista la aplicación para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y el release. Un proceso en línea aún puede estar esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o procesos hijos. Trata `not reported` como falta de evidencia. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y generaciones de aplicación devueltos.

## Inspeccionar un stack {#inspect-one-stack}

Elige una pregunta e introduce los nombres de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador.
Ejecuta tú mismo el comando resultante contra el controlador deseado.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comienza con una instantánea y luego espera dos observaciones saludables
de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede ponerse en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de release, lanzamiento e infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta algún requisito previo, [inspecciona los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime spinners y estilos   |
| `--version`                               | Imprime la versión de la CLI                           |
| `--help`                                  | Ayuda por comando                                      |

Los comandos que admiten `--json` devuelven un único resultado `{ "ok": true, "data": ... }`
en stdout; los errores usan `{ "ok": false, "error": ... }` en stderr. La salida legible por máquina
es un contrato de acción explícito. Los comandos no compatibles rechazan la bandera **antes
de cargar o ejecutar su acción**, con salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también se aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Su operación puede haberse
completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones grandes de registros permanezcan completas
al canalizarse hacia otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del daemon** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Actualizaciones locales de runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **Supervisión del sistema operativo** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Compilaciones y releases del controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisión de releases** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topología** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida y observación de aplicaciones** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Información y sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalado** | `scale` |
| **Diagnóstico y almacenamiento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [entrega del sistema Linux](./cluster.md#linux-system-delivery), [preparación de gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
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
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones de
dependencias de arranque en SQLite privado sin iniciar aplicaciones. Requiere permisos de administrador,
utiliza procesos lectores separados y acotados, y devuelve los fallos por aplicación conservando
los últimos metadatos exitosos. Las lecturas del grafo siguen estando disponibles para los usuarios con rol de visor.
Actualiza después de reconstruir aplicaciones o dependencias; inspecciona los tiempos de fuente/captura y las
advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras el release anterior sigue en ejecución. Consulta la
[preparación de releases locales](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara la política de
`capacity` declarada del stack frente a las réplicas configuradas, listas y planificadas, y
opcionalmente prepara adiciones elegibles en el borrador de topología.

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada.
`export` escribe JSON portable; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese destino. La aceptación no modifica la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma
predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` termina con código 2 cuando la integridad es
desconocida o no coincide. Los comandos directos `up` y `down` requieren una instalación independiente. Para un cambio de esquema en un controlador en clúster, usa el flujo de trabajo revisado de esquema de backend. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo del backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite ejecución residente. `backend upgrade <sealed-dist> --check` valida un artefacto candidato y uno de reversión. Sin `--check`, reemplaza únicamente un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado; puede reconciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pasa `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no está disponible; `--check` nunca otorga control, escribe recibos ni inicia un backend. En el caso de una instalación de usuario gestionada en macOS cuya fuente preparada restaurada publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`, ejecuta `omnitron --json backend recover --certified-source --check` para inspeccionar el registro certificado y `omnitron --json backend recover --certified-source --review <sha256>` para autorizar la continuación de la misma versión sin combinarlo con un argumento de punto de control ni con otras marcas de recuperación. Pasar `--review` junto con un punto de control posicional se rechaza para que una inspección no pueda ejecutar la recuperación accidentalmente.

`omnitron backend install <sealed-runtime>` copia una versión verificada en almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y cualquier activación inconclusa. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; confirma la selección después de alcanzar la disponibilidad y conserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de gestión independiente para la recuperación. Si una actualización previa dejó el lanzador en una versión anterior, ejecuta `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza el lanzador de forma atómica bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza una activación inconclusa. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los inicios y las transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instala el candidato y luego ejecuta su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta y el alcance de la migración; su JSON también informa `directPairRestartProtocol: 1` cuando se admite el reemplazo directo en frío A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para aplicaciones gestionadas por controlador como servicio de usuario que necesitan una nueva entrega o verificación de recibo antes de un cambio de propietario. Puedes ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un worker supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones SQLite en ambas versiones. Los controladores, los workers inscritos y las instalaciones sin un rol gestionado comprobado comparan ambos registros. Las migraciones de worker modificadas requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece la compatibilidad con el propietario en vivo. Usa `backend upgrade --check` para esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen criptográfico de configuración y los intentos de respaldo exactos. Al aplicar, solo se pueden cancelar esos intentos propios mediante sus revisiones de diario. El candidato aún valida el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o lo reanuda mientras conserva el propietario de ejecución y los procesos de aplicación. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o lo reanuda bajo el bloqueo compartido de migración. Después de una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, verificando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` exige ese plan aplicado exacto para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos ajenas y las transiciones de esquema de nodo local.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Verifica el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestras y de nodo que el destino del plan. El comando solo inspecciona la base de datos; ni aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión ordinaria de infraestructura y puede rechazarla mientras otra operación permanezca sin resolver.

Usa la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados del propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend las informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar procesos de aplicación activos. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el inicio ordinario rechaza un recibo anómalo del mismo arranque. Conserva la evidencia del fallo y prepara un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios de sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporciona cada PID registrado previo al fallo de aplicación, worker y descendiente como una lista separada por comas, incluidos los procesos que no sean de Node. El plan vincula los tiempos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando solo escribe registros privados de plan/sellado; no abre SQLite, no detiene servicios ni envía señales a aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del antiguo propietario hayan finalizado, que ambos servicios configurados estén detenidos, que los grupos de propiedad observados estén vacíos, que cada tiempo de vida registrado haya desaparecido y que los sockets de ejecución estén ausentes en el kernel. Las observaciones desconocidas o incompletas, o cambios en la configuración, el diario, la sesión de arranque o el plan rechazan la recuperación. Solo se puede eliminar un socket del propietario cuya obsolescencia esté comprobada. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba abarca las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no tienen una contención equivalente a cgroups: un proceso ya desvinculado y reasignado a otro padre que nunca se registró en esa cohorte no puede descubrirse de forma fiable. Incluye los descendientes registrados de forma independiente y audita el drenaje; no trates una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben completarse con éxito.

La barrera de arranque de macOS utiliza `kern.bootsessionuuid`, compartida con la inspección del tiempo de vida de los procesos. El texto histórico de `kern.boottime` puede variar mientras el mismo kernel sigue en ejecución; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita una reconciliación explícita incluso cuando su texto difiera. Un nuevo plan vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para el inicio normal. Las identidades heredadas o malformadas de escritores de registros permanecen sin confirmar mientras su PID esté activo; los diagnósticos explican la incertidumbre y la recuperación solo continúa después de establecer la finalización nativa.

Un propietario de reemplazo compatible consume el acuse de recibo una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node conserva el descriptor de archivo bloqueado después de que el asistente finaliza; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro duradero de consumo también evita la repetición cuando falla la publicación final del acuse de recibo. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones frente a otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y evidencia nativa nueva. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometas una reversión incondicional al binario anterior después de otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulta [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación de artefactos nativos. `omnitron runtime update`
se encarga de la transición revisada de la supervisión local, Console y las pilas registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits ejecutables y la compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de pilas, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una sola vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el comprobante duradero sin conexión. Si se indica un digest, también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni reproducir una operación |
| `omnitron runtime update recover <digest>` | Libera una admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de procesos |
| `omnitron runtime update reserve <directory>` | Registra un espacio de trabajo de compilación temporal bajo el bloqueo de limpieza local antes de compilar |
| `omnitron runtime update discard <directory>` | Libera y elimina un espacio de trabajo de compilación temporal registrado cuando ya no es necesario |

Establezca `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progreso delimitados por saltos de línea en
stderr durante `omnitron --json runtime update`. Para un ámbito de desarrollo sin cambios
en una copia de trabajo limpia de Omnitron, `pnpm exec xec update local-auto --status`
inspecciona el comprobante actual y `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
previsualiza o aplica el siguiente commit calificado mediante `local-sync`.

Para consultar el progreso durante una actualización local, ejecute `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el comprobante incluso mientras el daemon está caído o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicite `omnitron --json runtime update status <digest>`.

Ejecute Xec desde una copia de trabajo limpia de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revise el ámbito devuelto, las condiciones de disponibilidad y las limitaciones de recuperación antes
de aplicarlo. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones listadas. Inspeccione
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repita una operación incierta. Si el candidato ya sirve el estado
revisado, use `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración usa `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un
runtime verificado para el mismo commit y productor nativo de Node; una copia de trabajo modificada requiere
una nueva preparación. En la copia de trabajo de desarrollo, también descubre la
compilación de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba del sistema de archivos
local al proceso de su destino verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la hora de cambio de cada entrada sin volver a leer el mismo contenido. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un nuevo proceso o una copia distinta verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia juntos hasta cuatro paquetes independientes. La instalación vacía en disco
hasta 16 archivos regulares juntos y luego los directorios después de sus descendientes. Cada
fase espera a su E/S admitida antes de devolver un error, y la instalación
se publica solo después de que la verificación y la durabilidad tengan éxito. Estos límites reducen el
trabajo en serie sin cambiar la admisión de copias de seguridad, estado en vivo ni reversión.

En las compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
comprobante de instalación en cuanto se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso separado reclama el directorio
de compilación temporal. Mantenga el mismo `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecute `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación y cualquier error, o
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspeccionar y retirar runtimes instalados sin referencias en
`$OMNITRON_HOME/runtime/releases/` (protegiendo las 5 versiones más recientes, los árboles tocados
recientemente y las referencias activas/de reversión/Docker). Tras una interrupción, ejecute
`pnpm exec xec update local-cleanup` para reanudar. Los commits locales limpios reutilizan un
árbol `node_modules` congelado y verificado bajo `.runtime-build.lock`, y las comprobaciones de espacio
de compilación detectan automáticamente los volúmenes de respaldo de imágenes de disco de macOS (aumente el
límite mínimo de capacidad de 1/64, acotado entre 1 y 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Los subcomandos de actualización auxiliares de Xec también incluyen `xec update revalidate`,
`xec update reattest`, `xec update deploy` y `xec update host-auto`. El worker comprueba la identidad
del directorio y el bloqueo de compilación antes de la eliminación. El runtime instalado y el comprobante
de actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura respecto al trabajo en ejecución. Su plan nombra exactamente los
intentos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar. Las restauraciones,
los resultados desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando la
admisión; nunca se tratan como cancelaciones exitosas.

La salud de la aplicación preparada sigue siendo el piso de aceptación hasta la verificación
final. En `apply`, una salud peor se rechaza antes de la admisión o de cambios de
procesos; el plan revisado no se reemplaza por una línea base más débil. La mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de la aplicación,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Las vistas previas de infraestructura de arranque en frío validan las generaciones de gateway conservadas
de la copia de trabajo del proyecto y etiquetan los rechazos con códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`), de modo que un servicio par no saludable o no verificado
se informa por separado del propio gateway.
Esto no hace que una rotación de worker sea compatible con un plan anterior. Consulte
[límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea de reinicio privada conserva su digest de integridad completo. La comparación de su
intención de reinicio excluye únicamente las marcas de tiempo `loadedAt` del proyecto, por lo que recargar definiciones
idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa roles, aplicaciones, salud, observadores de origen, definiciones
de lanzamiento conservadas, Console y contenedores nativos bajo un único plazo de 15 minutos.
Una observación de inicio o disponibilidad explícitamente pendiente puede estabilizarse dentro de ese
presupuesto. Una intención modificada o una propiedad ajena provoca un rechazo inmediato. Una lectura perdida o una
observación expirada registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspeccione el comprobante y reconcilie el estado completo
de servicio, o solicite la recuperación; ninguna de las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID informado. El mismo motivo aparece en
`receipt.error` cuando inspecciona la actualización sin conexión. Una observación `console`
puede identificar una publicación pendiente de Console. Una observación `applications` puede
nombrar la aplicación que espera una nueva generación de proceso.

Al aplicar el digest revisado, primero se registra `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras la Console actual y las aplicaciones siguen sirviendo. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El comprobante registra cuándo
comenzó y terminó la asignación en `consoleAllocation.target`. Una vez que la Console
anterior libera su dirección, el controlador inicia ese mismo contenedor y lee su
sello de compilación sobre HTTP. Una respuesta de Docker perdida se reconcilia contra el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original aún posee el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y detiene el inicio de la aplicación. El mismo error puede bloquear la recuperación
en esta compilación. Inspeccione el ID original en `plan.consolePublication.containerId`,
el comprobante de asignación y la compilación servida sobre HTTP antes de programar una
recuperación asistida por operador. Conserve el contenedor existente y su configuración
hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor posee el
nombre público tras el apagado supervisado. Libera al predecesor revisado
por su ID de Docker completo antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo comprobante de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a comprobar una
asignación lista conserva la hora en que estuvo lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos
inacabados listados en el plan. Un intento que ya terminó se observa sin
reproducirlo. El controlador
requiere entonces un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo comprobante
nativo de actualización antes de restaurar las programaciones y admitir efectos de copia de seguridad. Las programaciones
guardadas se reanudan después de persistir `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras está retenida, un único observador delimitado vuelve a comprobar el
comprobante después de un segundo. Nunca borra reclamaciones de copia de seguridad desconocidas ni reescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación
perdida deja `draining` en el comprobante. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque de pilas revisado, a menos que cada pila
ya cuente con la revisión exacta de preservación de infraestructura guardada. Instalar un nuevo
candidato no añade esta capacidad al runtime anterior. Para una instalación
anterior, compruebe primero una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, prepare `local-sync` de nuevo.
El paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión del propietario.
Consulte [traspaso del backend](./backend-handoff.md) para conocer su ámbito y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una instantánea
del sistema de archivos verificada (`RuntimeArtifact`). Una instantánea modificada invalida la
prueba; no constituye una autorización duradera para ejecutar o activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona el stack de destino. Haz coincidir el ID de lanzamiento y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Comprueba el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida privada. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado en esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` produce una definición vinculada al lanzamiento de retorno, al commit de la sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revisa sus bloqueadores antes de detener nada. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La conciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarte si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release`, el resumen `--manifest` y el `--node-id` originales. Esto comprueba las aplicaciones en ejecución sin iniciar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas tras el fallo de un requisito previo. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando correspondiente de administrador en Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica el host y la evidencia de reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su homólogo local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador caído y su concesión. Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente
`omnitron.config.ts` en el directorio de trabajo actual o en cualquier
directorio ancestro.

| Opción                       | Efecto                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                 |
| `-p, --project <name>`       | Nombre inicial del proyecto (por defecto: autodetección desde CWD) |
| `-f, --foreground`           | Ejecuta el daemon adjunto a la terminal o al supervisor |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker  |
| `--no-watch`                 | Deshabilita la observación de archivos en todo el daemon |
| `--master`                   | Primera ejecución: configura como maestro en un clúster |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección del maestro opcional |
| `--webapp` / `--no-webapp`   | Activa o desactiva el inicio automático de la interfaz de Console |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso sigue atendiendo RPC tras la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa de ese estado y regresa sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon — detiene de forma ordenada cada proyecto, stack y
contenedor de infraestructura gestionado que pertenezca a esta instalación independiente. Admite `--json` global
y sale con código distinto de cero si el apagado falla o no se puede alcanzar el daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los trabajos activos y en cola,
y el soporte para la publicación en almacenamiento compartido. Admite `--json` para puertas de CI o
pipelines.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, restringidos opcionalmente a un `[project]` registrado.
Admite `--json` para clientes de agentes o CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un único trabajo de compilación por su ID, incluidas sus puertas, progreso y último error.
Pasa `--follow` para observar las transiciones de fase hasta que el trabajo se estabilice; admite
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por su ID sin alterar las ranuras ocupadas por
otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para un stack local o remoto utilizando el
mismo método de solo lectura que el diálogo de despliegue de Console. Admite `--json` y
sale con código distinto de cero si se rechaza.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación sobre el mismo propietario y los contenedores conservados |
| `--add-application <name>` | Con `--infrastructure preserve`, revisa la incorporación de una aplicación independiente (sin dependencias de inicio ni migraciones) en un destinatario que admita `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve` y `--deployment-review`, revisa el retorno desde una expansión de una sola aplicación |
| `--prepared <digest>` | Vuelve a comprobar un origen de reemplazo preparado exacto |
| `--recovery-release <id>` | Revisa un lanzamiento de retorno cualificado para escrituras en el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de cualificación nativa para el lanzamiento de recuperación |
| `--recovery-probe <commit>` | Commit completo de Git de la sonda de recuperación de aplicación cualificada |
| `--first-write` | Inspecciona las aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. Un código de salida `0` significa alcanzable;
distinto de cero significa que el daemon está detenido o inalcanzable. Admite `--json`.

### `omnitron kill` {#omnitron-kill}

Fuerza la terminación del proceso del daemon local cuando `omnitron down` no responde. No
realiza el drenado ordenado de las aplicaciones; inspecciona posteriormente los procesos en ejecución y los recibos del propietario.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente,
el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa
el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su
fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de las aplicaciones tienen
responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes de propietario/backend sin detener procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par de systemd dedicado. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lee ambas vistas previas de tiempo de ejecución conservadas bajo la identidad de servicio dedicada de Linux. |
| `omnitron service system-transition <operation>` | Supervisa una transición revisada del par de systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`); `--recovery-review` también acepta el SHA-256 de un `prepared.json` anterior al reemplazar un operador directo incompatible rechazado. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué informa |

La preparación asigna por defecto ambos roles al tiempo de ejecución sellado seleccionado. `--owner-runtime`
selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable
nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala
con el mismo hash de propietario, hash de backend seleccionado y ámbito de servicio después del apagado
revisado. Repite `service install --prepare` mientras está detenido para revisar diferentes
roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio
de ejecución, ámbito y servicios nativos; su entorno privado validado se conserva
exactamente, incluidos los secretos ausentes del shell actual. Los registros guardados no válidos
rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo
de operación del tiempo de ejecución y requiere procesos detenidos y servicios nativos inactivos; un
PID faltante por sí solo es insuficiente. No detiene servicios, no elige un respaldo ni
actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones solo de backend usan `backend upgrade` y conservan
el propietario actual.

| Plataforma | Ámbito (`--scope user\|system`) | Qué se escribe |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (por defecto para maestro) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |
| Linux | `system` (por defecto para esclavo) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |

**Los reinicios ocurren solo tras fallos**, por lo que `up` y `down` conservan su
significado original. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un
fallo o un `SIGKILL` sale de forma anómala y se vuelve a iniciar
(`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure`
en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que `omnitron up`
bifurca — una única ruta de código del daemon con dos lanzadores — y ese punto de entrada
mantiene una guarda de PID de instancia única, por lo que nunca pueden enlazarse
ambos a la vez.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación desde código fuente actualiza sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquete reparada se vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC informan éxito únicamente para las aplicaciones confirmadas en línea; inspeccione un lanzamiento fallido o en curso antes de reintentar.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm del espacio de trabajo consumidor y el archivo de bloqueo de distribución |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de las aplicaciones locales observadas; `--reuse-only <digest>` reutiliza una compilación verificada sin volver a compilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido sobre la infraestructura revisada y continúa observando. Agregue `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica las importaciones y muestra el origen activo. Para una pila, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. `--explain` ejecuta un diagnóstico sin conexión de los metadatos del registro local, la revisión/árbol del checkout, el archivo de bloqueo/entradas, las versiones resueltas del SDK y `previous.identity` (`device-changed-without-uuid`; los nuevos recibos de macOS vinculan el UUID del volumen APFS + inodo) sin contactar al propietario (`admission: "not-checked"`). Admite `--json` global. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma un nuevo lanzamiento `preserve` (o un cambio restringido a los `staticCheckoutFiles` declarados) en un SDK de registro aceptado sin cambios, sin afectar otras pilas. Acepta IDs de commit de consumidor completos en minúsculas SHA-1 (40 hex) o SHA-256 (64 hex) que coincidan con el formato de objetos del repositorio. |
| `omnitron sdk prepare [checkout] --check` | Averigua si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omita `--check` para retenerla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento del SDK registrado frente al propietario. Omita `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y conserva el intento incierto anterior en el historial. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura o prepara una transición revisada de SDK de registro congelado con artefactos de reversión explícitos (verificando los IDs de objeto de consumidor completos SHA-1/SHA-256; en una primera transición sin recibo de SDK previo, puede retener un parche exacto confirmado de `@omnitron-dev/prism` para reversión bajo `plan.before.rollbackPatch`; establezca `OMNITRON_SDK_INSPECTION_PNPM` en un binario absoluto de pnpm al inspeccionar un proyecto local par que fije un pnpm diferente) |
| `omnitron sdk vendored` | Restaura los archivos del SDK confirmados en el repositorio y verifica la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes del SDK retenidos y los enlaces de dependencias sin volver a compilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina. El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no crea un observador en segundo plano. Mantenga ese comando en ejecución o reanúdelo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y aplicaciones fuente detenidas. Con `--stack`, también comprueba la pila local nombrada. Se niega a sobrescribir ediciones no relacionadas o salidas cuya propiedad no se haya registrado antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces; no reinicia las aplicaciones ni certifica su disponibilidad. Inspeccione `sdk status` y el estado revisado de la pila antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de compilación de Turbo, el productor nativo de Node y los resúmenes de salida. Informa una compilación actualizada únicamente cuando coinciden con el punto de control de compilación guardado. Las fuentes o dependencias modificadas, una compilación incompleta o un punto de control anterior requieren que `sdk dev` vuelva a compilar; la inspección nunca instala, compila ni reinicia aplicaciones.

Para una pila que ejecuta una instalación confirmada de SDK de registro, `sdk status --stack` también verifica las nuevas generaciones de aplicaciones producidas por una cadena de actualizaciones de tiempo de ejecución `local-sync` aceptadas (usando la línea base `registrySdk` de solo lectura adjuntada por `runtime update prepare` cuando un `registeredPath` vinculado se resuelve en su `root` físico y las generaciones en servicio, el ID de propietario, el ID de detención retenido y el inventario coinciden en prepare, admit, restore y accept). `registrySdk` es evidencia de línea base únicamente para `sdk status --stack`: nunca muta los recibos de instalación ni autoriza la selección, recuperación, conciliación o migración del SDK, y no puede ser emitida por un plan abortado, una reversión, una detención/inicio simple, `preservationRenewal` ni un checkout modificado. Durante la retención del SDK, las líneas de progreso informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo una vez cada 2 segundos (y una vez en `verify`).

La observación del SDK utiliza Xec Loader para la observación del sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declare las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no admitidas o sin límite producen un error explícito. Se detectan los guardados atómicos, los cambios se fusionan y las ediciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no desencadenan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa se estabilice.
Consulte [desarrollo de SDK local y despliegues de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con múltiples pilas con nombre. Registre el repositorio una sola vez; las configuraciones en subdirectorios aportan pilas a ese propietario. Consulte [proyectos y pilas](./projects.md) para conocer la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una vez |
| `omnitron project configuration list <project>` | Lista los orígenes de configuración propios |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada pila de origen; la opción `--registration` preserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura un origen importado como un registro independiente sin reiniciar las aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite `--json` global |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Cancela el registro (no elimina archivos) |
| `omnitron project scan` | Escanea los arranques de aplicaciones e informa sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores típicos:
`dev`, `staging`, `prod`). Los stacks delimitan los despliegues y la
infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks en todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crear un nuevo stack (`-t, --type local\|remote\|cluster`, por defecto `local`; `-a, --apps` nombres separados por comas o `all`, por defecto `all`) |
| `omnitron stack delete <project> <stack>` | Eliminar un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Estado por aplicación dentro del stack (y espera opcional de confirmación de despliegue remoto) |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluyendo su ID de operación y cualquier ID de versión |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Vista previa de administrador o confirmación de [observaciones de contenedores preservados](#revalidate-local) (`--checkout-restart` enlaza un backend local anterior previo a la recuperación de reinicio del gateway de checkout). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Vista previa de administrador o confirmación de una [recarga de Lua de gateway local](#reload-local-gateway) en un stack local de árbol de trabajo en ejecución con contenedores preservados (`--revalidate` comprueba tras un reinicio de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisar un cambio de gateway local tras un arranque en frío sin iniciar aplicaciones.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtener una versión faltante del almacén configurado, comprobar la admisión del destino y preparar los archivos en un stack local o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Iniciar el stack. Una versión explícita pasa a ser la selección local duradera. Los inicios posteriores la reutilizan. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` aplican o revierten una expansión de una sola aplicación. |
| `omnitron stack start <project> <stack> --working-tree` | Iniciar un stack local detenido desde su origen registrado y limpiar su selección de versión. Los stacks solo de versión rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanudar la versión retenida en los nodos tras una detención confirmada de clúster. Los resultados parciales y no confirmados finalizan con código distinto de cero. Inspeccione cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeccionar cada destino con `--dry-run`. El modo predeterminado detiene aplicaciones y contenedores, conservando los volúmenes. Agregue `--keep-infrastructure` para detener aplicaciones preservando los contenedores y la propiedad. Use el mismo modo y resumen (`digest`) para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Mostrar detalles del entorno de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también deshabilita la reanudación automática de aplicaciones
y preserva la versión seleccionada. Un reinicio del backend o del propietario no las vuelve
a iniciar; use un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no pueda
confirmar la retención bloquea la preparación en lugar de recibir una alternativa destructiva.
Consulte [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops).

### Después de un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación retenida y una aprobación existente de inicio con preservación.

```bash
omnitron --json stack revalidate sample dev
```

Compare el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspeccione `data.launch` antes de decidir si confirmar.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La supervisión recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónelo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pase el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto inspecciona los
contenedores nuevamente. Un contenedor de reemplazo o un cambio en el propietario, la configuración
o el enlace de ingress bloquea la confirmación. Ninguno de los pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una versión ni ejecuta migraciones.

### Recargar un módulo Lua de gateway local {#reload-local-gateway}

En un stack local de árbol de trabajo en ejecución, de propiedad independiente y con un contenedor
de gateway preservado, un administrador puede revisar y recargar un único archivo
`lua/*.lua` existente (modo `0644`) modificado entre dos commits de Git distintos de 40 caracteres
sin detener aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits de los objetos Git locales, verifica que HEAD, el índice
de Git y los archivos montados en vivo coincidan con `--to`, valida los cuatro montajes de gateway
de solo lectura (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga previamente confirmada
solo espera la reconciliación del monitor) junto con un `digest` SHA-256 de 64 caracteres.
Confirme con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

La recarga prueba la configuración de OpenResty, registra un recibo de intención privado en
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envía una señal `HUP`,
espera a los workers de reemplazo bajo el mismo proceso maestro y renueva la aprobación de inicio
guardada solo cuando `launch` es `renew`. Si se pierde el acuse de recibo RPC
durante la confirmación, la CLI finaliza con código distinto de cero con `outcome: "unknown"` y no
reintenta automáticamente; inspeccione el stack y la vista previa de nuevo antes de tomar otra
acción.

Para un stack local deshabilitado, use `--retained-stop <uuid>` con la detención actual completada con `--keep-infrastructure` (una detención de gateway en frío sin ningún monitor de infraestructura activo en ejecución establece `coldGateway: true` en `stack stop --keep-infrastructure --dry-run` y requiere una confirmación independiente del inventario más un `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` y `--retained-stop` son mutuamente excluyentes, y `--retained-stop` debe ser un UUID v4 en minúsculas. Compruebe cada ID de contenedor retenido, hora de inicio y hash de Lua. Mantenga los mismos commits y UUID de detención al agregar `--review <digest>`. La vista previa y la confirmación informan `savedStart: null` y `launch: "separate-review-required"`. Las aplicaciones permanecen detenidas. El recibo del gateway no autoriza un SDK, una copia de seguridad ni una migración de base de datos.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una versión retenida, inspeccione el inicio con preservación antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Tras la detención revisada, use el resumen (`digest`) devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión de la versión y la evidencia nativa de la infraestructura.
Omite el aprovisionamiento, la configuración inicial, las migraciones, las cargas estáticas y el aprovisionamiento del
entorno; una discrepancia rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta instalada
puede invalidar el resumen anterior, lo que requiere una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación. Un
inicio simple o un inicio automático no puede reemplazarla silenciosamente por una reconciliación. La opción explícita
`--infrastructure reconcile` es una operación de aprovisionamiento, configuración inicial y
migración revisada por separado. Consulte [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer los límites de responsabilidad.

Antes de un primer inicio o después de cambiar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. El JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` significa que las comprobaciones de requisitos previos pasaron, posiblemente con creaciones o descargas
planificadas; `1` significa que se encontraron bloqueos; `2` significa que la evidencia está incompleta
o que la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones de
base de datos ni el inicio de las aplicaciones. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de los contenedores, los cambios de especificación,
el estado de salud, la disponibilidad de imágenes y volúmenes con nombre, los montajes de enlace (`bind mounts`) y los conflictos de puertos del host.
Las comprobaciones de hosts de destino remotos permanecen explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración
cargada del demonio; recárguela después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturar declaraciones de despliegue portables en la máquina de compilación calificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Leer la configuración pública del host y los resúmenes de unidad para la versión y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestiguar una configuración privada instalada y autorizar una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalar las configuraciones de host revisadas usando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprobar las subdirecciones emitidas de la red principal de Monero frente a una billetera usando huellas digitales con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisar la versión y el destinatario de un stack detenido. Pasar el resumen devuelto a `--review` registra esa ubicación (confirme los lanzamientos con `stack confirm-start --journal-run <ids...>`). |

Una decisión de ubicación identifica el destino. Verifique la salud del entorno de ejecución y los datos de las aplicaciones después del lanzamiento. [Ciclo de vida de las versiones](./releases.md)

## Ciclo de vida de la aplicación {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro (mostrando `Source build <state> · attempt <N> · accepted <N|none>` cuando está presente), `omnitron watch suspend <app>` para pausarlo mientras el proceso sigue ejecutándose y `omnitron watch resume <app> <receipt>` para restaurar ese registro ante cambios futuros.

Estos comandos aceptan un argumento `[app]`. Sin especificar una aplicación,
operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` emiten únicamente salida de texto y rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación con nombre a través del daemon en ejecución. Un inicio global de la flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detiene + inicia |
| `omnitron reload [app]` | Recarga secuencialmente los hijos supervisados para una aplicación bootstrap con nombre, deteniéndose ante el primer fallo de un hijo, cambio de identidad o tiempo de espera de salud de 30 segundos. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre completo de aplicación como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente usa su definición de lanzamiento registrada, incluso después de recargar un proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, `start` y `restart` aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede alcanzar al daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Confirma siempre el estado observado de la aplicación con `omnitron list --json` tras un mensaje de daemon no disponible o una conexión interrumpida, en lugar de reintentar a ciegas. Usa `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste la
exclusión de una aplicación en un stack habilitado. Un inicio posterior del stack o una
recuperación en el arranque puede volver a iniciar esa aplicación. No utilices un recibo
de detención exitoso como garantía de que un puerto o una identidad de carga de trabajo
permanezca disponible para un reemplazo.
`stack stop` registra una intención duradera para **todo el stack**; no sustituye a
la exclusión de una aplicación mientras sus hermanas permanecen activas. El
[contrato de propietario con alcance](./backend-handoff.md#owner-compatibility) proporciona
la barrera de bajo nivel, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por cada proceso de la topología |
| `omnitron status` | Resumen general del daemon (aplicaciones, tiempo activo, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para su registro. |

Cancelar la solicitud de confirmación de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con el estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para un nuevo [proyecto inicial](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas hijas de `omnitron list`.** Cada fila con sangría es
una entrada de la topología de procesos de la aplicación, y dos de sus columnas
indican algo que un único número no puede expresar.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios
procesos y la fila muestra uno de sus PID, por lo que también imprime
su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha
desviado respecto a lo que declara la topología, se muestra como `×1/2` en
amarillo; `doctor` informa de esa misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada contabiliza los reinicios de esa fila.
El supervisor mantiene un contador de reinicios por hijo, y un pool no es un
hijo del supervisor, por lo que para una fila de pool la respuesta honesta es que
no se rastrea. `0` haría que «nunca reiniciado» y «no contabilizado»
parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID muestra la fila —
no el de la aplicación. Un hijo que se reinició hace una hora bajo una aplicación que
lleva activa una semana mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recopiladores acotados que **System** en Console. Un nodo con nombre se consulta a través de la malla autenticada. El JSON incluye el destino, los tiempos de recopilación, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver fallos por recopilador. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo cada medición exitosa.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, cada aplicación reportada en línea y ninguna infraestructura o nodo faltante. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera de transporte agotado deja el resultado sin confirmar. Inspecciona el stack y el historial de despliegues antes de repetir la solicitud.

## Monitoreo {#monitoring}

El modo residente utiliza servicios independientes para el propietario y el guardián del backend. Consulta [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros en tiempo real. Omite `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas en tiempo real |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra por expresión regular en el mensaje |
| `--file` | Lee desde los archivos de registro (respaldo automático cuando el daemon está fuera de línea) |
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
y contadores de reinicios. Pulsa `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del daemon y de las aplicaciones a partir de indicadores de `titan-health`.
Omite `[app]` para obtener el resumen completo del daemon; admite `--json` y finaliza con código distinto de cero
cuando el estado general es degradado o no saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de CPU actual, memoria, latencia, contadores RPC y confirmación del almacenamiento
de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspecciona esperas agregadas, contadores de tablas, `databaseBytes` de toda la base de datos, tamaños de relaciones (`metrics_samples`, `logs`, `sync_ingested`) y tamaños/escaneos de índices de `metrics_samples` usando el perfil local de PostgreSQL del plano de control |

### `omnitron telemetry reset` {#telemetry-reset}

Los administradores pueden restablecer las métricas y los registros operativos por separado en la CLI o en Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Los administradores pueden previsualizar el tamaño del historial seleccionado con `--dry-run` (opción predeterminada). `--scope` acepta `metrics`, `logs` o `both`. `--review` y `--receipt` requieren un UUID v4 en minúsculas y no pueden combinarse entre sí ni con `--dry-run`; se rechazan los flags duplicados `--scope`, `--review` o `--receipt` y los argumentos posicionales excedentes. Un restablecimiento elimina permanentemente ese historial para todas las aplicaciones en la base de datos PostgreSQL del controlador (`public.metrics_samples` y/o `public.logs`), incluidas las copias sincronizadas. Los registros de auditoría, recibos de sincronización, archivos de registro, copias de seguridad y bases de datos remotas permanecen intactos. Pueden aparecer entradas en cola o nuevas después del restablecimiento.

Confirma una vez con `--review <uuid>` en la misma sesión y alcance dentro de los dos minutos siguientes. Los fallos de validación previos al inicio informan `outcome: "not-started"`. Si se pierde la respuesta de confirmación, la CLI finaliza con estado `1` y devuelve `{ scope, outcome: "unknown", receiptCommand }`; inspecciona `--receipt <uuid>` con el mismo alcance en lugar de repetir el restablecimiento.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud reportada por la aplicación, la disponibilidad declarada y la disponibilidad HTTP/TCP.
Un proceso activo o un HTTP 200 no pueden anular una comprobación de aplicación fallida. Sin un
nombre de aplicación, incluye cada aplicación local y la infraestructura declarada del stack.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto
el modo legible como el modo JSON finalizan con estado 1 cuando cualquier comprobación está degradada o no saludable;
la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea contenedores Docker locales y hosts SSH registrados mediante
`OmnitronDiscovery.scanAll` para detectar procesos y contenedores gestionados por Omnitron
que aún no están rastreados en el registro. Útil al adoptar una flota existente.

## Escalado {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del
proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no pueden redimensionarse.
El recuento debe ser un entero positivo seguro. Un pool fijo acepta desde 1 hasta su
`maxInstances` configurado (el tamaño declarado cuando no se configura un máximo).
Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su
máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto cambia la membresía en tiempo de ejecución hasta el reinicio. No reescribe la
configuración de la aplicación; el reinicio restaura el tamaño declarado y el escalado automático
permanece activo. El resultado informa el recuento observado del pool seleccionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` devuelve la solicitud, la
observación y `lifetime: "until-restart"`. Si una solicitud enviada agota su tiempo de espera o
su resultado es desconocido, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud
sin modificar la aplicación. Actualizar únicamente el backend no añade esta
capacidad a un propietario en ejecución.

## Diagnóstico {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una revisión completa de toda la instalación que informa los problemas junto con la
evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del demonio,
ya que un demonio cuyo esquema ha desaparecido sigue respondiendo perfectamente
a las RPC.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que
proviene, por lo que esta tabla coincide con la lista que utiliza la salida:

| Área | Qué inspecciona |
| ---- | --------------- |
| `daemon` | Si responde, qué tan rápido lo hace, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y el estado de Linux RAID o NVMe. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, la actualidad de sus sondas nativas (`infra.health-probe`), los márgenes de capacidad de almacenamiento/MinIO (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), sus puertos publicados y los contenedores desvinculados del stack |
| `db` | Accesibilidad, las tablas que necesita el demonio, migraciones pendientes y el tamaño o hinchazón de las tablas `public.logs` y `public.metrics_samples` (incluida la antigüedad de la fila más vieja y la indicación de previsualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Código fuente más reciente que su salida de compilación, código fuente nunca compilado y un demonio más antiguo que la compilación que está ejecutando |
| `webapp` | Si la consola se está sirviendo y si su proxy alcanza al demonio |
| `logs` | Un mensaje que domina los errores del día; repetición dominante cuando ningún mensaje individual lo hace; líneas almacenadas por duplicado; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede activarse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el demonio |
| `auth` | Qué métodos RPC responden sin credenciales y si el demonio es accesible fuera de este host |
| `doctor` | Una comprobación que falló por sí misma, de modo que una omisión nunca pase desapercibida |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |
| `--volumes-only` | Inspecciona los volúmenes montados bajo demanda (agrupados por huella de socket, dispositivo e ID del sistema de archivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara las observaciones actuales de los volúmenes montados con una instantánea JSON guardada mediante `--volumes-only` |

El código de salida es `1` cuando algún hallazgo tiene gravedad `error`, por lo
que funciona como puerta de control en CI.

**Qué significa "no se encontraron problemas".** Una comprobación que no puede
ejecutarse se informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra cinco comprobaciones consigo y un
demonio que no responde arrastra siete. Sin esa sección, una omisión silenciosa
y un resultado limpio se muestran de forma idéntica, y apuntan al operador en
direcciones opuestas.

Con `--json`, la misma distinción se representa mediante dos campos:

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

`ok` significa "no se encontró nada"; `complete` significa "se examinó todo".
Una puerta de control que solo lee `ok` no puede distinguir una instalación
saludable de una no examinada.

Los hallazgos llevan un `id` estable: `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, etcétera. Una entrada en `skipped` indica el id bajo
el cual habría informado su comprobación, o `prefix.*` cuando una comprobación
informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo: el demonio se
niega a iniciarse con una configuración que no puede cargar, en lugar de
arrancar sin aplicaciones, por lo que este hallazgo equivale a lo que habría
indicado un `omnitron up` fallido en el directorio de ese proyecto. La
comprobación lee los archivos directamente en lugar de consultar al demonio,
porque un demonio que conserva una configuración cargada hace horas no puede
saber si el archivo se ha editado desde entonces.

### `omnitron storage roots` {#omnitron-storage-roots}

Previsualiza o guarda las identidades del sistema de archivos locales de la
instancia (`device` + `inode`) para reservas opcionales por lotes de
almacenamiento del controlador (inicializables mediante
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Agrega `--native` para apuntar directamente al host local nativo. En un demonio
maestro gestionado con raíces virtuales configuradas, estas raíces también
activan la [protección de reserva de métricas del controlador](./observability.md#virtual-host-reserve-protection).
Consulta [Raíces de almacenamiento y reservas por lotes](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico profundo de una aplicación: servicios expuestos, desglose de
memoria y solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderiza el grafo de dependencias de DI en vivo en lugar de memoria/servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (`mermaid` por defecto) |
| `--focus <token>` | Restringe el grafo a un token y su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (`both` por defecto) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando tienen apariencia de JSON; de lo
contrario, se tratan como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras combinar las
anulaciones de proyecto, stack y por aplicación) con los valores secretos
censurados de forma predeterminada. Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Muestra los valores secretos en texto claro (solo `admin`; invoca `OmnitronDaemon.revealEnv` y registra una entrada en el historial de auditoría) |

## Demonios remotos {#remote-daemons}

Usa las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un nodo remoto (puerto `9700` por defecto) |
| `omnitron remote remove <alias>` | Anula el registro |
| `omnitron remote list` | Lista los nodos remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspecciona roles en ejecución, observaciones de propietarios y procesos de aplicación por alias o UUID exacto del nodo registrado (pasa `--health` para incluir el estado de salud actual del demonio y las aplicaciones con códigos de fallo acotados) |

## Operaciones de flota {#fleet-operations}

Agregación entre todos los nodos remotos (y el demonio local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado de toda la flota |
| `omnitron fleet health` | Estado de salud de toda la flota |
| `omnitron fleet metrics` | Métricas agregadas de toda la flota |
| `omnitron fleet list` | Lista los miembros de la flota con la actualidad de su latido y las revisiones activas de retención de ubicación |
| `omnitron fleet drain <member-id> [--apply]` | Previsualiza (por defecto) o establece una retención de ubicación de punto final exacto; los procesos en ejecución permanecen activos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Previsualiza o elimina una retención de ubicación cuando el miembro tiene un latido reciente (`<= 30s`) y una revisión coincidente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Previsualiza o elimina una retención de ubicación en un miembro sin conexión y lo marca como desconectado (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un grupo de activos estáticos locales publicado previamente frente a los bytes fijados de solicitud y recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa una transición directa del sistema Linux sin detener las cargas de trabajo |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Ejecuta o inspecciona una transición del sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Para un sistema Linux registrado, sigue [entrega y transición](./cluster.md#linux-system-delivery).
Para activos de aplicación, consulta [preparación y publicación de puerta de enlace](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, actualidad de la concesión, época y operaciones cercadas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Libera la concesión actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la configuración
del demonio.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacena un secreto mediante entrada oculta en terminal o stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Lee un secreto descifrado |
| `omnitron secret list` | Lista todas las claves (valores ocultos) |
| `omnitron secret delete <key>` | Elimina un secreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa o rota de forma atómica `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de un secreto JSON de la bóveda `{ "user", "password" }` para [comprobaciones de salud JSON-RPC acotadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se conecta al controlador local activo seleccionado,
realiza una lectura de la bóveda, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`)
y los tokens de credenciales ASCII imprimibles (rechazando `"`, `#`, `\`, y `:`
en `user`), serializa escritores concurrentes mediante un directorio de
preparación `.{name}.pending` con permisos `0700`, ejecuta `fsync` sobre el
archivo y el directorio padre, y renombra atómicamente `health.netrc` en su
ubicación definitiva. Rechaza enlaces simbólicos, enlaces duros, archivos no
gestionados, modos o UID incorrectos o tamaños > 4096 bytes; un escritor
interrumpido deja `.{name}.pending` bloqueando nuevas sincronizaciones hasta
que el operador verifique la salida y limpie el directorio de preparación. Monta
el directorio padre en modo de solo lectura dentro del contenedor en lugar de
enlazar el archivo directamente.

El demonio almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
archivo `~/.omnitron/secrets.enc` es una fuente de migración heredada. Un
demonio en ejecución es propietario de las escrituras en la bóveda. Una
escritura RPC rechazada nunca recurre a modificar sus archivos.

Omite el valor para introducirlo sin eco en una terminal, o proporciónalo desde
una fuente segura por stdin. La entrada está limitada a 64 KiB; se elimina un LF
o CRLF final. Se rechazan la entrada vacía y las fuentes en conflicto entre
argumento posicional y `--stdin`. Los valores posicionales siguen siendo
compatibles, pero emiten una advertencia porque el historial del shell y los
argumentos de proceso pueden exponerlos. `secret get` imprime el valor de forma
deliberada; úsalo únicamente cuando esa salida sea intencionada.

Mantén las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias
limitan qué aplicación recibe el valor. No incluyas credenciales en archivos
fuente, paquetes de frontend ni argumentos de comandos. El cifrado en reposo no
elimina la necesidad de proteger la frase de contraseña de la bóveda, las copias
de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a
través del canal stdin SSH de Xec, en lugar de incrustar credenciales en
argumentos de comandos. La concesión de despliegue existente sigue cercando esas
operaciones. La configuración del nodo se materializa en archivos privados
(0600) para que las aplicaciones puedan reiniciarse de forma independiente del
controlador; un administrador de ese host puede leerla. La salida de la
migración utiliza el censurador de diagnóstico común, pero las aplicaciones
igualmente deben evitar imprimir valores secretos por sí mismas. Las migraciones
fallidas o interrumpidas no se reintentan automáticamente: inspecciona su
registro antes de decidir si volver a ejecutarlas.

## Despliegue {#deployment}

### Despliegue de proyectos — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ejecuta un pipeline de despliegue de un solo paso
registrado (verificado contra `OMNITRON_DEPLOYMENT_TARGET` — consulta
[Verificar un recibo de despliegue](./releases.md#deployment-target)) o un reemplazo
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

También puedes desplegar o revertir una release compilada directamente mediante
`omnitron stack start <project> <stack> --release <id>`. Volver a una release
anterior utiliza el mismo flujo de trabajo revisado con el ID anterior. Para un
stack local, consulta [Fijar un stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` y `omnitron rollback` son rechazos conservados: finalizan
con un código de salida distinto de cero sin modificar las aplicaciones, porque
su antigua ruta por aplicación no podía instalar una versión solicitada ni
restaurar un artefacto anterior. Las mutaciones RPC correspondientes también
rechazan la operación antes de realizar cambios en la base de datos o en los
procesos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin enviarlo ni iniciarlo. Para compilar una
release con commits de origen, manifiestos y puertas de validación, usa
`omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de servicios ocultos de Tor para cada contenedor de
Tor en esta máquina, o limita el resultado a un `[project]` y `[stack]`
específicos. Admite la opción global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestructura {#infrastructure}

Gestiona los contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según el campo `omnitronConfig.infrastructure` de
cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona e inicia todos los servicios de infraestructura |
| `omnitron infra down` | Elimina los contenedores pertenecientes a la configuración independiente actual y conserva sus volúmenes. La opción heredada `--volumes` es rechazada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecciona este host, o resuelve un stack registrado y muestra sus contenedores locales u observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Visualiza los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre el shell de PostgreSQL del stack local o ejecuta una consulta SQL una sola vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre el shell de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisa (`--dry-run`), ejecuta (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspecciona (`--status`) migraciones a través del propietario del stack registrado (`OmnitronProject`); añade `--release <id> --ledger <file>` para migraciones preparadas de releases locales con registros por programa. Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulta [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrea los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. En el caso de proyectos que declaran stacks con nombre, utiliza el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo del ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida una definición JSON y su grafo de dependencias sin conexión |
| `omnitron pipeline list` | Lista todos los pipelines |
| `omnitron pipeline show <id>` | Inspecciona una definición y su revisión actual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definición JSON o reemplaza su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Persiste una solicitud revisada estable sin ejecutarla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reclama e inicia una solicitud preparada una sola vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continúa un punto de control revisado sin volver a ejecutar el trabajo completado |
| `omnitron pipeline reconcile <runId>` | Inspecciona los recibos de lanzamiento remotos sin despachar nuevo trabajo |
| `omnitron pipeline run <id> [--params-file <file>]` | Lee la revisión actual y la envía para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecciona los pasos, intentos, estado, salida retenida y verificación opcional del recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita la cancelación y espera a la ejecución en propiedad |

Todos los métodos RPC de pipelines requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulta [Automatización Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos, o de cada base de datos de stack aprovisionada localmente si no se pasa argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de los objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de un stack |
| `omnitron backup full` | Recorre las bases de datos de los stacks, los buckets de MinIO declarados, las claves de Tor y el estado del daemon en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, stack, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, todas las bases de datos (`all`) o una pasada completa (`full`) |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configura una
[exclusión programada de base de datos](./configuration.md#scheduled-database-exclusions)
en el daemon propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copia de seguridad manual. Su salida JSON incluye los valores cargados de
`scheduledDatabaseExclusions` y el campo `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Utiliza el proyecto y el stack explícitos para las copias de seguridad de recursos. La infraestructura retenida
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El daemon verifica
la propiedad del contenedor y utiliza su ID inmutable. El índice del archivo registra el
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

Una pasada `full` informa sobre cada destino de forma independiente, incluidos los inventarios de buckets
no declarados y los fallos. Cubre los recursos aprovisionados en el daemon receptor;
no contacta automáticamente con daemons remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados en el stack. La captura explícita de artefactos puede indicar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos fluye por el pipeline compartido de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en los
argumentos de comandos del host. Una instantánea se publica únicamente después de la transferencia y la
validación del archivo. Los cambios de inventario durante la copia, los nombres de objeto no admitidos y los nombres
que colisionan en un sistema de archivos portable provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Detén los escritores cuando se requiera consistencia de aplicación. La restauración sobrescribe las
claves archivadas, deja las demás claves intactas y requiere un bucket existente. Si la restauración
se interrumpe, reconcilia el destino antes de reanudar los escritores.

Los volcados de bases de datos utilizan un archivo de preparación privado y un único plazo límite para el proceso local,
la compresión, la escritura de archivos y la publicación. El presupuesto de transferencia predeterminado para bases de datos es de
30 minutos por volcado o restauración. Configúralo en cada daemon, tal como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea en modo exclusivo; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
indica el nombre del archivo y la incertidumbre. Inspecciona esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan únicamente después de que el índice SQLite confirme
de forma duradera la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o un
fallo al eliminar el archivo conservan el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un estado de salida distinto de cero
en la CLI. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen la ausencia de datos de diagnóstico de un índice vacío y siguen
mostrando los stacks sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada
que falló previamente permanece como advertencia en una consulta de estado que, por lo demás, es exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de bases de datos y
`databaseFreshness` (`source: 'postgres-index'`, que clasifica las bases de datos PostgreSQL locales
inventariadas en `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, además de `unreachableStacks` e `inventoryIncomplete`,
también incluidos en `omnitron backup list`) junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos personales de inicio de `psql` y se detienen en el primer error
SQL. Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantén detenidos los escritores e
inspecciona el destino antes de decidir si restaurar nuevamente o recuperar
de otra manera.

Que un cliente local de Docker finalice no demuestra que su comando dentro del contenedor se haya
detenido. El pipeline informa la limpieza sin resolver en lugar de afirmar que terminó.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este daemon;
las transferencias S3 y los archivos de Tor tienen límites separados. Las anulaciones por base de datos y la
terminación verificada de exec dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operación
existente de `OmnitronBackups`. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos separado para la CLI.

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
`cancel` solicita al propietario que detenga ese intento y espera su confirmación acotada.
Una reconciliación exitosa puede devolver una copia de seguridad **fallida**: esto significa que se confirmó
su ejecución detenida, no que se haya creado un archivo. Un resultado inacabado o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo completo
en el error JSON. Un intento sin revisar conserva su reserva de recurso. Ninguno de los comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos vencida lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lee su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución terminó. Un recibo `unknown` significa que el plazo límite
transcurrió y la ejecución aún necesita reconciliación. El UUID de la operación vincula el
recibo con el diagnóstico del daemon que incluye la fase de transferencia y el conteo de bytes del
archivo. En compilaciones anteriores, consulta la pasada programada correspondiente o el error del daemon
cuando un recibo solo informe `BACKUP_FAILED`.

### Revisar una copia de seguridad con estado desconocido {#backup-unknown-review}

**Disponible desde Omnitron 0.4.13.** Cuando la reconciliación del ejecutor no puede establecer el
resultado de una copia de seguridad de base de datos, un administrador puede usar `omnitron backup acknowledge`
para permitir una nueva copia de seguridad sin afirmar que la anterior tuvo éxito, falló o se detuvo:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

El comando registra el actor autenticado, el motivo, la marca de tiempo y la revisión
examinada en el recibo original. Su estado permanece en `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación sin resolver
permanecen intactos. El ID de operación anterior no puede volver a ejecutarse. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución anterior se ha detenido o está ausente.
El controlador rechaza la revisión mientras aún sea propietario del intento o esté preparando un
traspaso de runtime. `backup operations` sigue mostrando los intentos desconocidos ya revisados.

Un estado de salida cero confirma únicamente que la revisión quedó confirmada. Tras una respuesta
interrumpida, inspecciona el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la reconciliación mantienen sus propias comprobaciones de resultado.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios gestionados estén detenidos mediante el ciclo de vida normal, el
apagado limpio del propietario registrado junto con evidencia nativa de procesos, y un runtime seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepara
la ventana de mantenimiento y la reversión antes de usar esta vía; el comando normal en línea
no requiere ningún apagado en un controlador compatible.

Una vez que se registra una revisión, la selección de runtime, el reemplazo de backend y la recuperación
rechazan cualquier controlador que no pueda preservar su historial y la restricción de restauración.
La reversión debe mantener un backend compatible, incluso si los lanzamientos de aplicación o el
propietario de la ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del daemon; no se ejecutan mientras el daemon está inactivo.
La captura activa, la restauración y la retención programada bloquean el traspaso de backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a activar las programaciones persistidas.

Omnitron 0.4.9 también aísla las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que el borrado de archivos grandes no detiene el
RPC ni los latidos (heartbeats). La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes siguen siendo independientes. Una eliminación se confirma solo después de eliminar sus archivos y la
entrada del índice. En caso de fallo, inspecciona el ID informado antes de reintentar:
es posible que los archivos ya no estén presentes mientras el índice conserva una limpieza sin finalizar.
El listado nunca finaliza esa eliminación implícitamente.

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
| `omnitron node add ...` | Registra un nodo (consulta los indicadores más abajo) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Pone en cola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker inscrito. Requiere permisos de administrador. |

Usa `omnitron --json node list` para la automatización de flotas. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo indica que el controlador aún no tiene observaciones. El mismo comando funciona con controladores anteriores.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de comprobación de nodos pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Clasifica
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que los tiempos de espera agotados de SSH o las salidas con formato incorrecto nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación con clave SSH, el registro de nodos conserva una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una selección explícita de credenciales. Las claves en línea existentes se trasladan al almacén de secretos durante el inicio. Si el almacén no está disponible, se conserva la credencial original para su recuperación y el controlador informa de la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras
de origen retenidas con PostgreSQL utilizando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la
transacción de almacenamiento duradero de Titan. El origen acepta la prueba solo después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` toma `1` de forma predeterminada y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye recuentos, filas de origen sin resolver y un objeto
`continuation`. Reanuda sus valores `after`, `through` y `epoch` mediante `--after`, `--through` y
`--epoch`. Tras un acuse de recibo fallido, vuelve a intentar con el mismo cursor. Repetir una
reparación completada no genera muestras nuevas.

El origen debe admitir el protocolo de reconciliación. Un nodo anterior sin
entradas no verificadas responde sin realizar operaciones. Para un nodo anterior con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta
código SSH de forma silenciosa. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Indicadores de `omnitron node add` {#omnitron-node-add-flags}

| Indicador | Obligatorio | Valor predeterminado |
| ---- | -------- | ------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Solicitud oculta en terminal o lectura desde una tubería |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, un terminal interactivo muestra una solicitud enmascarada: **Enter**
envía la contraseña o la frase de paso de la clave, y **Ctrl+C** cancela sin modificar el nodo.
Una tubería se lee hasta EOF; se elimina un único salto de línea final LF/CRLF, mientras que los espacios se conservan.
La entrada está limitada a 64 KiB. Los secretos nunca se pasan como argumentos de línea de comandos.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

En `node update`, el secreto pertenece al método de autenticación registrado del nodo a menos que
`--ssh-auth` lo cambie explícitamente. Así, un nodo existente autenticado por clave recibe una frase de
paso de clave sin necesidad de repetir `--ssh-auth key`.

## Aplicación web (interfaz de consola) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el daemon. El inicio utiliza
el socket de administrador local del daemon en servicio, así como sus puertos configurados y su
política de publicación. `status` y `stop` inspeccionan Docker de forma independiente, por lo que un backend
con fallos no impide detener su Console. Una actualización de entorno de ejecución revisada y activa
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales del ciclo de vida utilizan bloqueo nativo de macOS/Linux.

Los cinco comandos admiten el indicador global `--json`. La salida de compilación incluye `distPath` y
`durationMs`; se captura la salida del subproceso del compilador. El inicio informa los valores observados de
`running`, `healthy`, `port`, `url` y `autoStart`; la detención informa `stopped` y
`autoStart`. Un valor nulo en `autoStart` significa que no existía ninguna configuración guardada del daemon para
actualizar. La apertura espera al lanzador del navegador del sistema e informa `browserOpened`
y si tuvo que iniciar Console primero.

Los errores del ciclo de vida distinguen entre `outcome: "not-started"` (por ejemplo, cuando el daemon
no está presente), `"unknown"` (la operación del contenedor falló y puede haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero falló un paso posterior,
como abrir el navegador del sistema). Un resultado aplicado
no es una reversión. Inspecciona `omnitron --json webapp status` antes de volver a intentarlo.


## Base de conocimientos (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimientos |
| `omnitron kb status` | Estado de salud y estadísticas del índice de la KB |
| `omnitron kb query <question>` | Prueba una consulta contra la KB |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ---- | ------- |
| `0`  | Éxito |
| `1`  | Error general (error de RPC, error de configuración, puerta fallida o bloqueador) |
| `2`  | Daemon inaccesible, `JSON_OUTPUT_UNSUPPORTED`, discrepancia de suma de verificación en `migrate verify`, o evidencia incompleta en `stack diagnose` / `release status` |
| `3`  | Error de autorización |
| `130` | Interrumpido mediante `Ctrl+C` (`SIGINT`) |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige a jq para cualquier
  comprobación automatizable mediante scripts.
- **`omnitron logs my-app -f --grep error`** — seguimiento acotado sobre un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — ten en cuenta la
  cadena JSON entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar qué se está
  ejecutando ya evita un doble inicio accidental.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con formato visual; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del entorno
de ejecución. Consulta [Lanzamientos y verificación](./releases.md) para ver los comandos de compilación, atestación,
transferencia al almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales de los stacks, la accesibilidad
de los nodos y el recuento de aplicaciones junto a sus últimos despliegues registrados.
`--json` incluye la misma evidencia. El código de salida `2` indica una respuesta incompleta,
incluida una identidad de lanzamiento actual no informada; no debe interpretarse como
"nada desplegado". `release list` y `show` describen los artefactos del controlador
y el historial de auditoría, no una garantía de que dichos artefactos estén ejecutándose actualmente.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo lectura
de los archivos retenidos, el arranque y la compilación del framework informada de cada stack.
No reinicia las aplicaciones ni modifica su evidencia de lanzamiento. El SHA-256 del archivo
y el recuento de bytes identifican cada lanzamiento coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodos no disponibles permanecen visibles. JSON mantiene estos
resultados en `installed`, separados de los recibos de lanzamiento verificados y del historial de auditoría.
Un arranque coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para lectores y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y almacena la contraseña generada en la bóveda; `--show` y `--census` la inspeccionan. `--remove` requiere el ID de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee el bloqueo de mantenimiento del gateway por defecto. `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones de Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y resúmenes (digests). Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la cualificación. `--stage` distribuye las compilaciones coincidentes del catálogo. `--apply` envía el plan después de que cada nodo quede cualificado. `--wait` sigue la cualificación o activación. Utilice `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización gestionada del backend revisada en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Utilice `--wait` para hacer el seguimiento. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Comprueba un resultado incierto frente a la evidencia actual del nodo (utilice `--superseded-by` al conciliar contra un commit sellado más reciente). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserva grupos de activos estáticos inmutables entre lanzamientos en un nodo remoto o de forma local (`--local`). Consulte [Grupos de activos estáticos inmutables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flujo de trabajo local de custodio mediante socket Unix para la aprobación bilateral Ed25519 + X25519 de enlaces de infraestructura heredados. Consulte [Enlaces de infraestructura retenidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecciona las CLI de proveedores de Agent Studio instaladas localmente y la disponibilidad de los adaptadores. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta un adaptador de suscripción local a un espacio de trabajo de proyecto o sala de planificación. Consulte [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comience con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto en la bóveda sin imprimir su valor. `--bytes` acepta de 16 a 1024 (predeterminado 32); `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves de la bóveda sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC y un valor de autenticación de bitcoind emparejados. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin modificarlos. Selectores opcionales repetibles: `--unit`, `--path`, `--snap`, `--config`. Las claves de configuración de credenciales son rechazadas. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtre con `--action`, `--resource`, `--actor` y `--before`. Continúe una página con `--before-id <entry-id>`; no combine ambas opciones de cursor. `--limit` acepta de 1 a 500 (predeterminado 50). |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas y `--leftovers apply` solicita la eliminación confirmada. Inspeccione el censo y la política del proyecto antes de aplicar la limpieza.

Los recibos de los planes de flota exponen las `backupOperations` de cada objetivo. La CLI y Console muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados permanecen disponibles. Un intento finalizado no necesita cancelación; los intentos activos nuevos o modificados requieren una nueva revisión. La reversión automática no tiene permiso para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere una activación de paquete (bundle) a partir de su recibo. Utilice el recibo producido por la operación correspondiente; la recuperación no es un lanzamiento nuevo ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a los stacks de aplicaciones. Las operaciones basadas en manifiestos utilizan `expectedGeneration` para comprobaciones de comparación e intercambio (compare-and-swap), de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente:

- `omnitron --json infra ingress configure <host.json>` — configuración inmutable única del proxy del host
- `omnitron --json infra ingress status` — lee las generaciones configuradas y observadas, `ownerRevisions` y `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — comprobación de admisión de solo lectura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparación inmutable + `nginx -t` real (`nativeConfigValidated: true`, devuelve `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicación atómica de enlaces simbólicos + confirmación de bucle invertido (loopback) (admite `preparedOwnerRevision` y el `takeover` heredado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — elimina un propietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — revierte un propietario utilizando `fromGeneration`, `expectedGeneration` y `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — revierte una transferencia inicial de origen heredado de secuencia 1 antes de que se una otro inquilino
- `omnitron --json infra ingress recover` — concilia una publicación interrumpida o un diario de transferencia (takeover)

Consulte [Ingress público propiedad del host](./infrastructure.md#host-owned-public-ingress) para ver los esquemas de manifiesto y los requisitos previos de transferencia.

Para una ventana de mantenimiento controlada, conserve los dominios, TLS y puertos reservados del propietario y utilice `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta. Valide y aplique antes de cambiar sus servicios o montajes estáticos. HTTPS devuelve `503`, `Retry-After: 60` y `Cache-Control: no-store`; otros propietarios conservan sus rutas. Conserve la generación anterior y la revisión de propietario de mantenimiento para `infra ingress restore`. Abra el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad. Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento persiste entre reinicios del daemon hasta una publicación o restauración explícita.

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

Consulte [Acceso a Console](./access.md) para la entrada de contraseñas, paginación de cuentas y cambios de rol atómicos. Consulte [Espacio de trabajo SSH](./terminal.md) para pines de host verificados de forma independiente, propiedad de sesiones y desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporcione `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o desde stdin |
| `omnitron access role` | Cambio de rol mediante comparación e intercambio (compare-and-swap) y revocación de sesión |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en una huella digital del host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este llamador |
| `omnitron terminal close` | Cierra una terminal propia |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones verificadas utilizan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulte [Espacio de trabajo de archivos](./files.md) para ver indicadores, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado del stack incluye una `stopOperation` duradera con confirmación por nodo. Una respuesta perdida queda sin confirmar y la CLI finaliza con error hasta que cada nodo requerido confirme la detención. Consulte [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops) para reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada comando de la CLI
- [Console](./console.md) — el equivalente con interfaz gráfica (GUI)
