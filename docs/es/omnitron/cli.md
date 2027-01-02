---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Busca comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía del operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión usan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración
se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un
demonio en ejecución.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión de código fuente en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprobar un nodo en ejecución {#check-a-running-node}

Comienza con comprobaciones de solo lectura. Sustituye `edge` por un nombre de la lista.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Qué quieres saber | Dónde mirar |
| --- | --- |
| ¿Qué código emitió la solicitud? | La versión de la CLI pertenece a la máquina que ejecuta el comando, incluso en una solicitud remota. |
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, propietario y guardián. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿Es reciente la observación? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos indentadas para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está la aplicación lista para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y la versión. Un proceso en línea aún puede estar esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o procesos secundarios. Trata `not reported` como evidencia faltante. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles devueltos y las generaciones de aplicación.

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

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de la versión, el lanzamiento y la infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta un requisito previo, [inspecciona los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno | Efecto |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | JSON legible por máquina; suprime indicadores de progreso y estilos |
| `--version` | Imprime la versión de la CLI |
| `--help` | Ayuda por comando |

Los comandos que admiten `--json` devuelven un resultado `{ "ok": true, "data": ... }`
por stdout; los errores usan `{ "ok": false, "error": ... }` por stderr. La salida para máquina
es un contrato de acción explícito. Los comandos no compatibles rechazan la marca **antes
de cargar o ejecutar su acción**, con salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también se aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Es posible que su operación se haya
completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones de registros grandes permanezcan completas
al canalizarse hacia otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del demonio** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo de backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Actualizaciones locales del runtime** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisión del SO** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Compilaciones y versiones del controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisión de versiones** | `stack check-release <project> <stack> <id>` |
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
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [entrega de sistema Linux](./cluster.md#linux-system-delivery), [preparación de gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Despliegue** | `deploy [project]`, `deploy build` |
| **Infraestructura y entrada** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Copias de seguridad** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso y archivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH y Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones
de dependencias de arranque en SQLite privado sin iniciar las aplicaciones. Requiere permisos de administrador,
usa procesos lectores separados acotados y devuelve los fallos por aplicación mientras
conserva los últimos metadatos correctos. Las lecturas del grafo siguen disponibles para los visualizadores.
Actualiza después de recompilar aplicaciones o dependencias; inspecciona los tiempos de origen/captura y
las advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras la versión anterior está en ejecución. Consulta
[preparación de versiones locales](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara la política de
`capacity` declarada del stack frente a las réplicas configuradas, listas y planificadas y,
opcionalmente, prepara las adiciones elegibles en el borrador de topología.

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada.
`export` escribe JSON portable; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese destino. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma
predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del demonio. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` sale con código 2 cuando la integridad es
desconocida o no coincide. `up` y `down` directos requieren una instalación independiente. Para un cambio de esquema en un controlador en clúster, usa el flujo de trabajo de esquema de backend revisado. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo del backend {#backend-replacement}

`backend status --json` informa si el daemon en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida un candidato y un artefacto de reversión. Sin `--check`, solo reemplaza un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado; puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pasa `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no esté disponible; `--check` nunca otorga el control, escribe recibos ni inicia un backend. Ejecutar una recuperación revisada (`--review <sha256>`) requiere un modo explícito: `--certified-source` (sin punto de control; para una instalación de usuario administrada en macOS cuya fuente preparada restaurada publicó un certificado de disponibilidad y luego salió bajo una retención `unconfirmed`), `--current-state` (sin punto de control) o `--certified-candidate` (que requiere tanto un `<checkpoint>` posicional como `--check` o `--review <sha256>`). Pasar `--review` con un `<checkpoint>` posicional simple sin `--certified-candidate` se rechaza para que una inspección no pueda ejecutar accidentalmente una recuperación.

`omnitron backend install <sealed-runtime>` copia una versión verificada en el almacenamiento permanente sin activación (emitiendo `receiverRetentionProtocol: 1` para instalaciones administrativas del receptor y el JSON `RuntimeCopyRefused` con `kind: 'runtime-copy-refused'` cuando las comprobaciones previas de reserva rechazan la operación antes de copiar). `omnitron backend installation [--recovery] --json` informa su selección de inicio, activación inconclusa y (con `--recovery`) registros de recuperación. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; este confirma la selección tras alcanzar el estado de disponibilidad y conserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de administración independiente para la recuperación. Si una actualización previa dejó el lanzador en una versión anterior, ejecuta `omnitron backend launcher --json` con la CLI actual. Esto verifica el runtime instalado seleccionado y actualiza de forma atómica el lanzador bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza una activación inconclusa. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los inicios y las transiciones del backend siguen verificando el runtime sellado completo.

Antes de programar un reinicio del propietario, instala el candidato y luego ejecuta su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

El resultado identifica las versiones actual y propuesta y el alcance de la migración; pasar `--check-return <selected-sha256>` (incompatible con `--schema-plan`) verifica tanto los runtimes de despliegue como de retorno, las migraciones bidireccionales y las vistas previas de infraestructura de arranque en frío en vivo en una sola inspección de solo lectura (`returnCheck`). Su JSON también informa `directPairRestartProtocol: 1` cuando se admite el reemplazo directo en frío A→C e `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para aplicaciones administradas por controlador de servicio de usuario que necesitan una nueva entrega o comprobación de recibo antes de un cambio de propietario. Puedes ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un worker supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los workers inscritos y las instalaciones sin un rol administrado comprobado comparan ambos registros. Las migraciones de worker modificadas requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece la compatibilidad con el propietario activo. Usa `backend upgrade --check` para esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen criptográfico de la configuración y los intentos de respaldo exactos. Al aplicar la operación, solo se pueden cancelar esos intentos propios a través de sus revisiones del diario. El candidato sigue validando el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un plan de transición privado. `omnitron backend guardian apply <plan> [--check]` lo valida o lo aplica/reanuda manteniendo el propietario de ejecución y los procesos de aplicación. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo de migración compartido. Tras una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, comprobando los runtimes originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan aplicado exacto para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos externas y las transiciones de esquema de nodos locales.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Comprueba el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestras y de nodo que el destino del plan. El comando solo inspecciona la base de datos; ni aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo un backend y un propietario detenidos. `--check` también realiza la revisión de infraestructura habitual y puede rechazarla mientras otra operación permanezca sin resolver.

Usa la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados del propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend las informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar procesos de aplicación activos. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el inicio ordinario rechaza un recibo anómalo del mismo arranque. Conserva la evidencia del fallo y prepara un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios de sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporciona cada PID registrado previo al fallo de aplicación, worker y descendiente como una lista separada por comas, incluidos los procesos que no sean de Node. El plan vincula los ciclos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando escribe solo registros privados de plan/sello; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una preparación nueva.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` exige que las identidades del antiguo propietario estén muertas, ambos servicios configurados detenidos, los grupos de propiedad observados vacíos, cada ciclo de vida registrado finalizado y los sockets de ejecución ausentes del kernel. Las observaciones desconocidas o incompletas, o un cambio en la configuración, el diario, la sesión de arranque o el plan rechazan la recuperación. Solo se puede eliminar un socket del propietario cuya obsolescencia esté demostrada. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no tienen un aislamiento equivalente a cgroup: un proceso ya desvinculado y reasignado a otro padre que nunca se haya registrado en esa cohorte no puede descubrirse de forma fiable. Incluye los descendientes registrados de forma independiente y audita el drenaje; no trates una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben tener éxito.

La barrera de arranque de macOS usa `kern.bootsessionuuid`, compartida con la inspección del ciclo de vida del proceso. El texto histórico de `kern.boottime` puede desviarse mientras el mismo kernel sigue ejecutándose; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita una conciliación explícita incluso cuando su texto difiera. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para un inicio normal. Las identidades de escritor de registros heredadas o mal formadas permanecen sin confirmar mientras su PID esté activo; los diagnósticos explican la incertidumbre y la recuperación solo continúa después de que se establezca la terminación nativa.

Un propietario de reemplazo compatible consume la confirmación una sola vez bajo un bloqueo del kernel antes de iniciar aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node conserva el descriptor de archivo bloqueado después de que finaliza el asistente; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro de consumo duradero también evita la repetición cuando falla la publicación final de la confirmación. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones contra otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y evidencia nativa nueva. Un runtime anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometas una reversión incondicional al binario anterior tras otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulta [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación de artefactos nativos. `omnitron runtime update`
se encarga de realizar una transición revisada de la supervisión local, Console y los stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, los enlaces, los bits ejecutables y la compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de stacks, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una vez ese plan exacto de SHA-256 |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Si se proporciona un digest, también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni volver a ejecutar una operación |
| `omnitron runtime update recover <digest>` | Libera la admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de proceso |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Previsualiza o reanuda las aplicaciones diferidas tras una actualización del runtime frente al digest de su plan registrado |
| `omnitron runtime update reserve <directory>` | Preasigna el contenedor de Console candidato sin detener los servicios en ejecución |
| `omnitron runtime update discard <directory>` | Libera una reserva de contenedor de Console sin usar registrada por esta instancia |

Establece `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progreso delimitados por saltos de línea en
stderr durante `omnitron --json runtime update`. Para un ámbito de desarrollo sin cambios
en un checkout limpio de Omnitron, `pnpm exec xec update local-auto --status`
inspecciona el recibo actual y `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
previsualiza o aplica el siguiente commit calificado mediante `local-sync` (reutilizando el
runtime instalado verificado y el plan preparado coincidente de una ejecución previa con
`--dry-run` cuando no ha cambiado nada). Establece `OMNITRON_DEV_BUILD_ENV` para incluir
variables de entorno de compilación adicionales en la lista de permitidos en compilaciones locales reutilizables.

Para consultar el progreso durante una actualización local, ejecuta `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el recibo incluso mientras el daemon está caído o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicita `omnitron --json runtime update status <digest>`.

Ejecuta Xec desde un checkout limpio de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revisa el ámbito devuelto, las condiciones de preparación y las limitaciones de recuperación antes de
aplicarlo. `pnpm exec xec update local-sync --review <digest>` ejecuta la
transición y puede reiniciar las aplicaciones enumeradas. Inspecciona
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya sirve el estado revisado,
usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un runtime
verificado para el mismo commit y productor nativo de Node; un checkout modificado requiere
una nueva preparación. En el checkout de desarrollo, también descubre la compilación
de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba de sistema de archivos
local al proceso de su destino verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la hora de cambio de cada entrada sin volver a leer los mismos contenidos. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un nuevo proceso o una copia distinta realiza la verificación de forma independiente. Una ruta serializada y
un SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes de forma conjunta. La instalación vacía en disco
hasta 16 archivos regulares juntos y luego los directorios después de sus descendientes. Cada
fase espera a su E/S admitida antes de devolver un fallo, y la instalación se publica
únicamente después de que la verificación y la durabilidad tengan éxito. Estos límites reducen el
trabajo en serie sin cambiar las copias de seguridad, el estado en vivo ni la admisión de reversión.

En las compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
recibo de instalación tan pronto como se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso independiente reclama el directorio
de compilación temporal. Mantén la misma variable `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación, cualquier error y el estado del worker de limpieza
`automatic` posterior a la aceptación desde `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, también expuesto como `cleanup` en
`xec update local-sync --status` y `xec update local-auto --status`;
el retiro automático libera referencias de rol obsoletas en
`runtime/local-updates/` únicamente a lo largo de una cadena ininterrumpida de traspasos
de propietario aceptados), o
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspeccionar y retirar runtimes instalados sin referencias en
`$OMNITRON_HOME/runtime/releases/` (protegiendo las 5 versiones más recientes, los árboles
tocados recientemente y las referencias activas, de reversión y de Docker). Tras una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. Los commits locales limpios reutilizan un
árbol `node_modules` congelado y verificado bajo `.runtime-build.lock` (funcionando entre
checkouts independientes de `pnpm exec`, reutilizando enlaces sellados del espacio de trabajo para una única
exportación de subruta aditiva bajo `verifyDepsBeforeRun=error` estricto y anidado, fallando
rápidamente antes de las lecturas de carga útil ante enlaces faltantes o enlaces duros externos, y leyendo
clones APFS en el orden de escritura del almacén en macOS), y las comprobaciones de espacio de
compilación detectan automáticamente los volúmenes de respaldo de imágenes de disco en macOS (eleva el mínimo
de capacidad de 1/64, acotado entre 1 y 8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Entre los subcomandos auxiliares de actualización de Xec también se incluyen `xec update revalidate`,
`xec update reattest`, `xec update deploy` (compatible tanto con systemd de Linux como con
políticas de gestor de usuario `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sella una preparación directa no confirmada mediante un operador verificado independiente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(retira una entrada de diario obsoleta `pending: 'prepare'` tras una instalación directa
aceptada o una reubicación histórica verificada; nunca una aplicación incierta),
`xec update fetch <commit> ... --baseline-catalog <file>`
(separa las descargas de archivos de los bloqueos de lectura),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(genera un Pipeline de solo lectura que mide el uso de disco asignado en Linux),
`xec host-operator <commit> ... --user-pair`
(registra un archivo verificado de gestor de usuario en `$OMNITRON_HOME/user-pair-operators/<review>`),
y `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(reanuda una preparación de lanzamiento de GitHub interrumpida con descargas por rangos acotadas).
El worker comprueba la identidad del directorio
y el bloqueo de compilación antes de la eliminación. El runtime instalado y el recibo de actualización
permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura con respecto al trabajo en ejecución. Su plan nombra los intentos
exactos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar. Las restauraciones,
los resultados desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando
la admisión; nunca se tratan como una cancelación exitosa.

La salud de la aplicación preparada sigue siendo el umbral mínimo de aceptación hasta la verificación
final. En `apply`, un estado de salud peor se rechaza antes de la admisión o de los cambios de
proceso; el plan revisado no se sustituye por una línea base más débil. La mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de la aplicación,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Las previsualizaciones de infraestructura de arranque en frío validan las generaciones de gateway conservadas del checkout del proyecto
y etiquetan los rechazos con códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), de modo que un
servicio par con problemas de salud o sin verificar se informa por separado del propio gateway
(y `probe-pending` en una asignación activa sin cambios puede estabilizarse dentro del
plazo de observación posterior al inicio).
Esto no hace que una rotación de worker sea compatible con un plan anterior. Consulta
[límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. La comparación de su
intención de reinicio excluye únicamente las marcas de tiempo `loadedAt` del proyecto, por lo que recargar definiciones
idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno, las
selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa los roles, las aplicaciones, la salud, los observadores de origen, las
definiciones de lanzamiento conservadas, Console y los contenedores nativos bajo un único plazo límite de 15 minutos.
Una observación de inicio o disponibilidad explícitamente pendiente puede estabilizarse dentro de ese
presupuesto. Una intención modificada o una propiedad ajena provocan el rechazo inmediato. Una lectura perdida o una
observación caducada registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspecciona el recibo y reconcilia el estado completo de
servicio, o solicita la recuperación; ninguna de las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el tiempo límite vencido en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID notificado. El mismo motivo aparece en
`receipt.error` cuando inspeccionas la actualización sin conexión. Una observación de `console`
puede identificar una publicación pendiente de Console. Una observación de `applications` puede
indicar la aplicación que espera una nueva generación de procesos.

Al aplicar el digest revisado, primero se registra `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras la Console actual y las aplicaciones están sirviendo. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El recibo registra cuándo
comenzó y finalizó la asignación en `consoleAllocation.target`. Una vez que la Console
anterior libera su dirección, el controlador inicia ese mismo contenedor y lee
su marca de compilación mediante HTTP. Una respuesta perdida de Docker se concilia contra el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original aún conserva el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y detiene el inicio de las aplicaciones. El mismo error puede bloquear la recuperación
en esta compilación. Inspecciona el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida mediante HTTP antes de programar
una recuperación asistida por el operador. Conserva el contenedor existente y su configuración
hasta que se haya establecido la identidad que está sirviendo.

El coordinador compilado con `d1068168` verifica qué contenedor mantiene el
nombre público tras el apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a comprobar una asignación
lista conserva la hora en que estuvo lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos
inacabados listados en el plan. Un intento que ya finalizó se observa sin
volver a ejecutarlo. A continuación, el controlador
requiere un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo recibo
nativo de actualización antes de restaurar las programaciones y admitir efectos de copia de seguridad. Las
programaciones guardadas se reanudan después de persistir `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras está retenida, un único observador acotado vuelve a comprobar el
recibo después de un segundo. Nunca borra reclamaciones de copia de seguridad desconocidas ni reescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Un acuse de recibo de liberación
perdido deja `draining` en el recibo. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque revisado del stack, a menos que cada stack
ya tenga la revisión exacta guardada de preservación de infraestructura. Instalar un nuevo
candidato no añade esta capacidad al runtime anterior. Para una instalación
más antigua, comprueba primero una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, prepara `local-sync` de nuevo.
El paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y mantiene el backend actualizado para la reversión del propietario.
Consulta [traspaso del backend](./backend-handoff.md) para conocer su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una instantánea
del sistema de archivos verificada (`RuntimeArtifact`) y acepta un callback opcional `readDetails`
que se ejecuta entre la verificación del digest y la comprobación final de vigencia en una
sola pasada. Una instantánea modificada invalida la
prueba; no constituye una autorización duradera para ejecutar ni activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona el stack de destino. Haz coincidir el ID de lanzamiento y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Comprueba el lanzamiento y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilar | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspeccionar | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida en privado. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado en esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` produce una definición vinculada al lanzamiento de retorno, al commit de la sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar la admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revisa sus bloqueadores antes de detener nada. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La conciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarte si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release` original, el digest de `--manifest` y `--node-id`. Esto comprueba las aplicaciones en ejecución sin iniciar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas después de que fallara un prerrequisito. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando de administrador de Linux correspondiente es `omnitron service inspect-stage-fence`. Conserva la observación y verifica la evidencia del host y del reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador inactivo y su concesión. Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente
`omnitron.config.ts` en el directorio de trabajo actual o en cualquier
directorio superior.

| Opción                       | Efecto                                                                    |
| ---------------------------- | ------------------------------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                                     |
| `-p, --project <name>`       | Nombre inicial del proyecto (predeterminado: autodetección desde CWD)     |
| `-f, --foreground`           | Ejecuta el daemon conectado al terminal o al supervisor                   |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker                      |
| `--no-watch`                 | Desactiva la observación de archivos en todo el daemon                    |
| `--master`                   | Primera ejecución: configura como maestro en un clúster                   |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección del maestro opcional |
| `--webapp` / `--no-webapp`   | Activa o desactiva el inicio automático de la interfaz de consola         |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al controlador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y regresa sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon — detiene ordenadamente cada proyecto gestionado, pila y
contenedor de infraestructura perteneciente a esta instalación independiente. Emite únicamente
salida de texto (rechaza `--json` y `OMNITRON_OUTPUT=json` con código de salida `2`
antes de comenzar) y sale con código distinto de cero si el apagado falla o no se puede
alcanzar al daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los
trabajos activos y en cola, y la compatibilidad con la publicación en almacenamiento compartido. Admite `--json` para puertas de
CI o pipelines.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, restringidos opcionalmente a un `[project]` registrado.
Admite `--json` para agentes o clientes de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un único trabajo de compilación por ID, incluidas sus puertas, el progreso y el último error.
Pasa `--follow` para observar las transiciones de fase hasta que el trabajo finalice; admite
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por ID sin perturbar las ranuras retenidas por
otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para una pila local o remota utilizando el
mismo método de solo lectura que el diálogo de despliegue de la Consola. Admite `--json` y
sale con código distinto de cero en caso de rechazo.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación en el mismo propietario y con los contenedores retenidos |
| `--add-application <name>` | Con `--infrastructure preserve`, revisa la incorporación de una aplicación independiente (sin dependencias de inicio ni migraciones) en un receptor compatible con `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, revisa el retorno desde una expansión de una sola aplicación (pasa la revisión resultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Vuelve a comprobar una fuente de reemplazo preparada exacta |
| `--recovery-release <id>` | Revisa una versión de retorno cualificada para escrituras sobre el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de cualificación nativa para la versión de recuperación |
| `--recovery-probe <commit>` | Commit completo de Git de la sonda de recuperación de aplicación cualificada |
| `--first-write` | Inspecciona aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. El código de salida `0` significa alcanzable;
un valor distinto de cero significa que el daemon está caído o inaccesible. Emite únicamente salida de texto
(rechaza `--json` y `OMNITRON_OUTPUT=json` con código de salida `2`; usa
`omnitron --json status` o `omnitron --json health` para comprobaciones estructuradas de
actividad).

### `omnitron kill` {#omnitron-kill}

Fuerza la terminación del proceso del daemon local cuando `omnitron down` no responde. No
realiza un drenaje ordenado de las aplicaciones; inspecciona los procesos en ejecución y los recibos del
propietario después.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente,
el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa
el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su
fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de aplicaciones tienen
responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes para propietario/backend sin detener los procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión de propietario instalada por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio de Linux dedicada publica su registro de supervisión verificado y retiene al predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par de systemd dedicado. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lee ambas vistas previas de entorno de ejecución retenidas bajo la identidad de servicio de Linux dedicada. |
| `omnitron service system-transition <operation>` | Supervisa una transición revisada del par de systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` también acepta el SHA-256 de un `prepared.json` precedente al reemplazar un operador directo incompatible rechazado (el comando oculto `omnitron service system-seal` sella una preparación directa no confirmada). |
| `omnitron service receiver-completion --request <base64url>` | Completa una instalación de receptor pasivo sin resolver a partir de su fuente verificada retenida mediante un inspector independiente sin reenviar la carga. |
| `omnitron service receiver-retention --request <base64url>` | Retira únicamente los elementos duplicados verificados `source/` y `runtime.tgz` de una etapa previa de receptor pasivo tras una instalación sucesora ordinaria. |
| `omnitron service user-enrollment --request <input>` | Inspección de inscripción de solo lectura del administrador de usuarios de Linux (requiere `--json`; no emite desafío de concesión ni mutación). |
| `omnitron service user-operator <operation> --review <digest>` | Recibe o inspecciona un operador cualificado e inactivo del administrador de usuarios de Linux (`inbox`, `place`, `inspect`) bajo la concesión activa de Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una propuesta del administrador de usuarios de Linux bajo la concesión activa de Fleet sin emitir ninguna mutación. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula un operador verificado y un plan de usuario de Fleet en el host inscrito (o inspecciona la aprobación retenida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Ejecuta una vez (`execute`) u observa (`observe`) el comando exacto aprobado del administrador de usuarios bajo la concesión activa de Fleet (el trabajador oculto `omnitron service user-pair-maintenance --selector <hex>` gestiona las retenciones revisadas de la puerta de enlace). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspecciona o recupera una barrera de preparación pasiva heredada durante una transición de entrega de sistema en Linux |
| `omnitron service recover-installation` | Inspecciona o recupera una instalación interrumpida del servicio del sistema operativo |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué informa |

La preparación asigna por defecto ambos roles al entorno de ejecución sellado seleccionado. `--owner-runtime`
selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable
nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala
con el mismo hash de propietario, hash de backend seleccionado y ámbito de servicio después del apagado
revisado. Repite `service install --prepare` mientras esté detenido para revisar diferentes
roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de
ejecución, ámbito y servicios nativos; su entorno privado validado se conserva
con exactitud, incluidos los secretos ausentes del shell actual. Los registros guardados no válidos
rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de operación del entorno de ejecución
y requiere procesos detenidos y servicios nativos inactivos; la ausencia de un
PID por sí sola no es suficiente. No detiene servicios, no elige un respaldo ni
actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend usan `backend upgrade` y conservan
el propietario actual.

| Plataforma | Ámbito (`--scope user\|system`) | Qué se escribe |
| ---------- | ------------------------------- | -------------- |
| macOS | `user` (predeterminado para maestro) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |
| Linux | `system` (predeterminado para esclavo) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |

**Los reinicios ocurren únicamente tras fallos**, por lo que `up` y `down` mantienen su significado
original. Un `omnitron down` ordenado sale con 0 y permanece detenido; un
fallo o una señal `SIGKILL` salen de forma anómala y se vuelven a lanzar
(`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure`
en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que bifurca `omnitron up`
— una única ruta de código del daemon con dos lanzadores — y ese punto de entrada
mantiene una protección de PID de instancia única, por lo que ambos nunca pueden
enlazar al mismo tiempo.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, al iniciar o reiniciar una aplicación desde código fuente se actualizan sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquetes reparada se vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC solo informan éxito para aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o en curso antes de reintentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm y el archivo de bloqueo de distribución del espacio de trabajo consumidor |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de aplicaciones locales observadas; `--reuse-only <digest>` reutiliza una compilación verificada sin volver a compilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido sobre la infraestructura revisada y continúa observando. Añade `--no-watch` para una única ejecución. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verifica las importaciones y muestra el origen activo. Para un stack, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. `--explain` ejecuta un diagnóstico sin conexión de los metadatos del registro local, la revisión/el árbol del checkout, el archivo de bloqueo y las entradas, las versiones resueltas del SDK y `previous.identity` (`device-changed-without-uuid`; los nuevos recibos de macOS vinculan el UUID del volumen APFS + inodo) sin contactar al propietario (`admission: "not-checked"`). Admite la opción global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirma un nuevo lanzamiento `preserve` (o un cambio restringido a los `staticCheckoutFiles` declarados) en un SDK de registro aceptado sin cambios, sin afectar a otros stacks. Acepta IDs de commit del consumidor completos en minúsculas en formato SHA-1 (40 hex) o SHA-256 (64 hex) que coincidan con el formato de objetos del repositorio. |
| `omnitron sdk prepare [checkout] --check` | Averigua si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omite `--check` para retenerla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento del SDK registrado frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y mantiene el intento incierto anterior en el historial. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaura o prepara una transición revisada de SDK de registro congelado con artefactos explícitos de reversión (verificando IDs de objeto del consumidor completos SHA-1/SHA-256; en una primera transición sin recibo de SDK previo, puede retener un parche exacto confirmado de `@omnitron-dev/prism` para reversión bajo `plan.before.rollbackPatch`; establece `OMNITRON_SDK_INSPECTION_PNPM` en un binario de pnpm absoluto al inspeccionar un proyecto local par que fije una versión diferente de pnpm) |
| `omnitron sdk vendored` | Restaura los archivos del SDK confirmados en el repositorio y verifica la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes del SDK retenidos y los enlaces de dependencias sin volver a compilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y aplicaciones
fuente detenidas. Con `--stack`, también comprueba el stack local indicado. Se
niega a sobrescribir ediciones no relacionadas o salidas cuya propiedad no se registró
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces;
no reinicia aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status`
y el estado revisado del stack antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de compilación
de Turbo, el productor nativo de Node y los resúmenes de salida. Solo informa de una compilación actualizada
cuando coinciden con el punto de control de compilación guardado. Las fuentes o dependencias modificadas, una
compilación incompleta o un punto de control anterior requieren `sdk dev` para volver a compilar; la inspección
nunca instala, compila ni reinicia aplicaciones.

Para un stack que ejecuta una instalación confirmada de SDK de registro, `sdk status --stack`
también verifica nuevas generaciones de aplicaciones producidas por una cadena de actualizaciones de tiempo de ejecución
`local-sync` aceptadas (utilizando la línea base de solo lectura `registrySdk`
adjuntada por `runtime update prepare` cuando una `registeredPath` enlazada se resuelve a
su `root` físico y las generaciones en servicio, el ID de propietario, el ID de detención retenido y el
inventario coinciden a lo largo de prepare, admit, restore y accept). `registrySdk` es
evidencia de línea base únicamente para `sdk status --stack`: nunca muta los recibos de instalación
ni autoriza la selección, recuperación, conciliación o migración del SDK, y
no puede ser emitida por un plan abortado, una reversión, una detención/inicio simple,
`preservationRenewal` o un checkout cambiado. Durante la retención del SDK, las líneas de progreso
informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo una vez
cada 2 segundos (y una vez en `verify`).

La observación del SDK utiliza Xec Loader para supervisar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no compatibles o sin límites producen un error explícito. Se detectan los guardados atómicos, se agrupan los cambios y las ediciones realizadas durante una compilación se procesan posteriormente. La salida generada y las dependencias instaladas no provocan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa se estabilice.
Consulta [desarrollo con SDK local y despliegues desde registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con múltiples stacks con nombre. Registra el repositorio
una sola vez; las configuraciones en subdirectorios aportan stacks a ese propietario. Consulta
[proyectos y stacks](./projects.md) para conocer la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una vez |
| `omnitron project configuration list <project>` | Lista los orígenes de configuración que posee |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origen; la opción `--registration` conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura un origen importado como un registro independiente sin reiniciar aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite la opción global `--json` |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Anula el registro (no elimina archivos) |
| `omnitron project scan` | Escanea los arranques de las aplicaciones e informa sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores
típicos: `dev`, `staging`, `prod`). Los stacks delimitan los despliegues y la
infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crear un nuevo stack (`-t, --type local\|remote\|cluster`, predeterminado `local`; `-a, --apps` nombres separados por comas o `all`, predeterminado `all`) |
| `omnitron stack delete <project> <stack>` | Eliminar un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Estado por aplicación dentro del stack (y espera opcional de confirmación de despliegue remoto) |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluido su ID de operación y cualquier ID de release |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Vista previa o confirmación de administrador de [observaciones de contenedores preservados](#revalidate-local) (`--checkout-restart` sirve de puente con un backend local anterior a la recuperación tras reinicio de la pasarela del checkout). Deja las aplicaciones detenidas o en ejecución tal como se encontraban. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Vista previa o confirmación de administrador de una [recarga Lua de la pasarela local](#reload-local-gateway) en un stack local en ejecución basado en árbol de trabajo con contenedores preservados (`--revalidate` realiza la comprobación tras un reinicio de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisar un cambio de pasarela local tras un arranque en frío sin iniciar las aplicaciones.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtener una release faltante del almacén configurado, comprobar la admisión del destino y preparar los archivos en un stack local o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Iniciar el stack. Una release explícita se convierte en la selección local persistente. Los inicios posteriores la reutilizan. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` aplican o revierten una expansión de una sola aplicación. |
| `omnitron stack start <project> <stack> --working-tree` | Iniciar un stack local detenido desde su código fuente registrado y limpiar su selección de release. Los stacks exclusivamente de release rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanudar la release retenida en los nodos de una detención confirmada de clúster. Los resultados parciales y no confirmados finalizan con código distinto de cero. Inspecciona cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspeccionar cada destino con `--dry-run`. El comportamiento predeterminado detiene las aplicaciones y los contenedores, conservando los volúmenes. Añade `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y su titularidad. Usa el mismo modo y digest para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Mostrar detalles del entorno de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también deshabilita la reanudación automática de aplicaciones
y preserva la release seleccionada. Un reinicio del backend o del propietario no vuelve a iniciarlas;
usa un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no pueda
confirmar la retención bloquea la preparación en lugar de recibir un mecanismo alternativo destructivo.
Consulta [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops).

### Tras un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
ha cambiado, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación retenida y una aprobación existente de inicio con preservación.

```bash
omnitron --json stack revalidate sample dev
```

Compara el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspecciona `data.launch` antes de decidir si confirmar.

| ¿Qué ha cambiado? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de inicio guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| El inicio anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El inicio guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pasa el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto vuelve a inspeccionar los
contenedores. Un contenedor de reemplazo o un cambio de propietario, configuración
o vinculación de ingreso bloquea la confirmación. Ninguno de los dos pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una release ni ejecuta migraciones.

### Recargar un módulo Lua de la pasarela local {#reload-local-gateway}

En un stack local en ejecución basado en árbol de trabajo, con titularidad independiente y un
contenedor de pasarela preservado, un administrador puede revisar y recargar un único archivo
`lua/*.lua` existente (modo `0644`) modificado entre dos commits de Git de 40 caracteres distintos
sin detener las aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde los objetos Git locales, verifica que HEAD, el índice de Git
y los archivos montados activos coincidan con `--to`, valida los cuatro montajes de solo lectura
de la pasarela (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga previamente confirmada
solo espera la reconciliación del monitor) junto con un `digest` SHA-256 de 64 caracteres.
Confirma con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

La recarga prueba la configuración de OpenResty, registra un recibo privado de intención en
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envía una señal `HUP`,
espera a los workers de reemplazo bajo el mismo proceso maestro y renueva la aprobación de inicio
guardada únicamente cuando `launch` es `renew`. Si el acuse de recibo RPC se pierde
durante la confirmación, la CLI finaliza con código distinto de cero y `outcome: "unknown"` y no
reintenta automáticamente; inspecciona el stack y vuelve a ejecutar la vista previa antes de realizar otra
acción.

Para un stack local deshabilitado, usa `--retained-stop <uuid>` con la detención `--keep-infrastructure` actual completada (una detención de pasarela en frío donde no hay ningún monitor de infraestructura activo establece `coldGateway: true` en `stack stop --keep-infrastructure --dry-run` y requiere una confirmación independiente del inventario más un `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` y `--retained-stop` son mutuamente excluyentes, y `--retained-stop` debe ser un UUID v4 en minúsculas. Comprueba cada ID de contenedor retenido, hora de inicio y hash Lua. Mantén los mismos commits y UUID de detención al añadir `--review <digest>`. Tanto la vista previa como la confirmación informan `savedStart: null` y `launch: "separate-review-required"`. Las aplicaciones permanecen detenidas. El recibo de la pasarela no autoriza un SDK, una copia de seguridad ni una migración de base de datos.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una release retenida, inspecciona el inicio con preservación antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Tras la detención revisada, usa el digest devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión de la release y la evidencia nativa de la infraestructura.
Omite el aprovisionamiento, la configuración inicial, las migraciones, las cargas estáticas y el aprovisionamiento
del entorno; cualquier discrepancia rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta instalada
puede invalidar el digest anterior y requerir una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma persistente la política de preservación. Un inicio
normal o un inicio automático no pueden sustituirla silenciosamente por una reconciliación. El uso explícito de
`--infrastructure reconcile` es una operación revisada por separado de aprovisionamiento, configuración inicial y
migración. Consulta [titularidad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer el límite de responsabilidad.

Antes de un primer inicio o tras modificar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. El formato JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` indica que las comprobaciones de requisitos previos pasaron, posiblemente con
creaciones o descargas planificadas; `1` indica que se encontraron bloqueos; `2` indica que la evidencia está incompleta
o que la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones de
base de datos ni el inicio de las aplicaciones. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la titularidad declarada de contenedores, cambios de especificación,
estado de salud, disponibilidad de imágenes y volúmenes con nombre, montajes bind y conflictos de puertos en el host.
Las comprobaciones de hosts de destino remotos siguen siendo explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración cargada
por el daemon; recárgala después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Capturar declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Leer la configuración pública del host y los digests de unidad para la release y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestar una configuración privada instalada y autorizar una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instalar las configuraciones de host revisadas usando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprobar las subdirecciones emitidas de la red principal de Monero frente a una cartera usando huellas con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisar la release y el destinatario de un stack detenido. Pasar el digest devuelto a `--review` registra esa ubicación (confirma los inicios con `stack confirm-start --journal-run <ids...>`). |

Una decisión de ubicación identifica el destino. Verifica el estado de salud del entorno de ejecución y los datos de las aplicaciones después del inicio. [Ciclo de vida de las releases](./releases.md)

## Ciclo de vida de la aplicación {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro (imprimiendo `Source build <state> · attempt <N> · accepted <N|none>` cuando está presente), `omnitron watch suspend <app>` para retenerlo mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro para futuros cambios.

Estos comandos aceptan un argumento `[app]`. Sin una aplicación especificada, operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` emiten solo salida de texto y rechazan `--json` y `OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json` para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación con nombre a través del daemon en ejecución. Un inicio a nivel de toda la flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recarga los hijos supervisados secuencialmente para una aplicación bootstrap con nombre, deteniéndose ante el primer fallo de un hijo, cambio de identidad o tiempo de espera de salud de 30 segundos. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre completo de aplicación, como `omnitron start project/test/api` o `omnitron stop project/test/api`, para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de una recarga del proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, start y restart aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede alcanzar al daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Confirma siempre el estado observado de la aplicación con `omnitron list --json` después de un mensaje de daemon no disponible o una conexión interrumpida, en lugar de reintentar a ciegas. Usa `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste una exclusión de aplicación en un stack habilitado. Un inicio de stack posterior o una recuperación al arranque puede volver a iniciar esa aplicación. No uses un recibo de detención exitoso como promesa de que un puerto o una identidad de carga de trabajo permanecerá disponible para un reemplazo. `stack stop` registra una intención duradera para **todo el stack**; no sustituye la exclusión de una aplicación mientras sus hermanas permanecen activas. El [contrato de propietario con alcance](./backend-handoff.md#owner-compatibility) proporciona la barrera de más bajo nivel, pero el ciclo de vida público por aplicación aún no expone esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación, luego una por proceso de la topología |
| `omnitron status` | Resumen general del daemon (aplicaciones, tiempo de actividad, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para su registro. |

Cancelar la solicitud de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para un nuevo [proyecto inicial](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía paso a paso de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas hijas de `omnitron list`.** Cada fila con sangría es una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan algo que un solo número no puede.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios procesos y la fila imprime uno de sus PID, por lo que también muestra su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha desviado de lo que declara la topología, se muestra como `×1/2` en amarillo; `doctor` reporta la misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada cuenta los reinicios de esa fila. El supervisor mantiene un recuento de reinicios por hijo, y un pool no es un hijo del supervisor, por lo que para una fila de pool la respuesta honesta es que no se rastrea. `0` haría que «nunca reiniciado» y «no contabilizado» parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID muestra la fila, no el de la aplicación. Un hijo que se reinició hace una hora bajo una aplicación que lleva activa una semana mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que Console **System**. Un nodo con nombre se consulta a través de la malla autenticada. El JSON incluye el destino, los tiempos de recolección, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, todas las aplicaciones reportadas en línea y ninguna infraestructura o nodo faltante. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado de transporte deja el resultado sin confirmar. Inspecciona el historial del stack y de despliegues antes de repetir la solicitud.

## Monitoreo {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián del backend. Consulta [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Consulta los logs en tiempo real. Omite `[app]` para leer el propio log del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas en flujo continuo |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Una severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra por expresión regular del mensaje |
| `--file` | Lee desde archivos de log (respaldo automático cuando el daemon está desconectado) |
| `--status` | Muestra la captura local, la cola duradera y el estado de confirmación en base de datos |
| `--node <name-or-id>` | Lee registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Usa el identificador completo de la aplicación para diagnósticos en producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o un prefijo de ID único a través del registro y utiliza el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file` son mutuamente excluyentes. Omite `--node` para la máquina local. La salida JSON registra el origen y el nodo; un resultado vacío no establece que no se haya producido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel interactivo en terminal que muestra en tiempo real el estado por proceso, la CPU, la memoria RSS y los recuentos de reinicios. Pulsa `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del daemon y de la aplicación a partir de los indicadores de `titan-health`. Omite `[app]` para obtener el resumen completo del daemon; admite `--json` y finaliza con un código distinto de cero cuando el estado general es degradado o no saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea actual de CPU, memoria, latencia, contadores RPC y confirmación del almacenamiento de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspecciona las esperas agregadas, los contadores de tablas, el valor `databaseBytes` de toda la base de datos, los tamaños de relación (`metrics_samples`, `logs`, `sync_ingested`) y los tamaños/escaneos de índices de `metrics_samples` utilizando el perfil local de PostgreSQL del plano de control |

### `omnitron telemetry reset` {#telemetry-reset}

Los administradores pueden restablecer las métricas y los logs operativos por separado en la CLI o en Console.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Los administradores pueden previsualizar el tamaño del historial seleccionado con `--dry-run` (el valor predeterminado). `--scope` acepta `metrics`, `logs` o `both`. `--review` y `--receipt` requieren un UUID v4 en minúsculas y no pueden combinarse entre sí ni con `--dry-run`; se rechazan los flags `--scope`, `--review` o `--receipt` duplicados y los argumentos posicionales excedentes. Un restablecimiento elimina permanentemente ese historial para todas las aplicaciones en la base de datos PostgreSQL del controlador (`public.metrics_samples` y/o `public.logs`), incluidas las copias sincronizadas. Los registros de auditoría, los recibos de sincronización, los archivos de log, las copias de seguridad y las bases de datos remotas permanecen intactos. Pueden aparecer entradas en cola o nuevas después del restablecimiento.

Confirma una vez con `--review <uuid>` en la misma sesión y alcance en un plazo de dos minutos. Los fallos de validación previos al inicio reportan `outcome: "not-started"`. Si se pierde la respuesta de confirmación, la CLI finaliza con estado `1` y devuelve `{ scope, outcome: "unknown", receiptCommand }`; inspecciona `--receipt <uuid>` con el mismo alcance en lugar de repetir el restablecimiento.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud reportada por la aplicación, la disponibilidad declarada y la disponibilidad HTTP/TCP. Un proceso activo o un HTTP 200 no pueden anular una comprobación fallida de la aplicación. Sin un nombre de aplicación, incluye todas las aplicaciones locales y la infraestructura de stack declarada.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto el modo legible para humanos como el modo JSON finalizan con estado 1 cuando alguna comprobación está degradada o no es saludable; la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea contenedores Docker locales y hosts SSH registrados a través de `OmnitronDiscovery.scanAll` para revelar procesos y contenedores gestionados por Omnitron que aún no están rastreados en el registro. Resulta útil al adoptar una flota existente.

## Escalado {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar. El recuento debe ser un entero seguro positivo. Un pool fijo acepta desde 1 hasta su `maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado). Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto cambia la membresía en tiempo de ejecución hasta el reinicio. No reescribe la configuración de la aplicación; el reinicio restaura el tamaño declarado y el escalado automático permanece activo. El resultado informa del recuento observado del pool seleccionado. Para los agentes, `omnitron --json scale <app> <count> --process <name>` devuelve la solicitud, la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota su tiempo de espera o su resultado es desconocido, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud sin modificar la aplicación. Actualizar únicamente el backend no añade esta capacidad a un propietario en ejecución.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un único recorrido por toda la instalación, informando de los problemas con la
evidencia que los identifica y el comando que los soluciona.

Lee la base de datos directamente en lugar de hacerlo a través del daemon,
porque un daemon cuyo esquema haya desaparecido sigue respondiendo a las RPC
perfectamente bien.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que
proviene, por lo que esta tabla es la misma lista que utiliza la salida:

| Área | Qué examina |
| ---- | ----------- |
| `daemon` | Si responde, qué tan rápido, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de RAID o NVMe en Linux. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, frescura de sus sondas nativas (`infra.health-probe`), márgenes de capacidad de almacenamiento/MinIO y cobertura de políticas de trabajos (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), sus puertos publicados y contenedores desvinculados de la pila |
| `db` | Accesibilidad, las tablas que necesita el daemon, migraciones pendientes y tamaño/hinchamiento de tablas en `public.logs` y `public.metrics_samples` (incluida la antigüedad de la fila más vieja y orientación para previsualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Código fuente más reciente que su resultado de compilación, código fuente nunca compilado y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si se está sirviendo la consola y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición dominante cuando ningún mensaje concreto lo hace; líneas almacenadas dos veces; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede dispararse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible desde fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, de modo que un vacío nunca sea silencioso |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (ver más abajo) |
| `--volumes-only` | Inspecciona los volúmenes montados bajo demanda (agrupados por huella de socket, dispositivo e ID de sistema de archivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara las observaciones actuales de volúmenes montados con una instantánea JSON guardada de `--volumes-only` |
| `--storage-job <file>` | Comprueba un JSON `StorageJobPolicy` local (`<= 128 KiB`, propiedad del invocador, sin enlaces ni permisos de escritura para grupo/otros; mutuamente excluyente con `--compare-volumes`) frente a `OmnitronInfra.observeStorage()` sin reservar espacio ni verificar escrituras (`data.jobCoverage`, `writeVerified: false`, hallazgo `infra.storage-job` en cobertura incompleta) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que
funciona como puerta de CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se
informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra cinco comprobaciones consigo y un
daemon que no responde arrastra siete. Sin esa sección, un
vacío silencioso y un resultado limpio se imprimirían de forma idéntica, y apuntan al
operador en direcciones opuestas.

En `--json` la misma distinción corresponde a dos campos:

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

`ok` significa «no se encontró nada»; `complete` significa «se examinó
todo». Una puerta que solo lea `ok` no puede distinguir una instalación
saludable de una no examinada.

Los hallazgos llevan un `id` estable — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, etc. Una entrada `skipped` nombra el
id bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación
informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo:
el daemon se niega a iniciarse con una configuración que no puede cargar,
en lugar de iniciarse sin aplicaciones, por lo que este hallazgo es lo que un
`omnitron up` fallido en el directorio de ese proyecto te habría indicado. La
comprobación lee los archivos en lugar de preguntar al daemon, porque un
daemon que mantiene una configuración cargada hace horas no puede saber si el
archivo ha sido editado desde entonces.

### `omnitron storage roots` {#omnitron-storage-roots}

Previsualiza o guarda identidades de sistema de archivos locales de instancia (`device` + `inode`) para
reservas por lotes opcionales de almacenamiento del controlador (inicializables mediante
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y
`OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Añade `--native` para apuntar directamente al host local nativo. En un daemon
maestro gestionado con raíces virtuales configuradas, estas raíces también activan
[la protección de reserva de métricas del controlador](./observability.md#virtual-host-reserve-protection).
Consulta [Raíces de almacenamiento y reservas por lotes](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos profundos para una aplicación — servicios expuestos, desglose de
memoria, solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderiza el grafo de dependencias de DI en vivo en lugar de memoria/servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (por defecto `mermaid`) |
| `--focus <token>` | Restringe el grafo a un token + su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (por defecto `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando tienen aspecto de JSON; de lo contrario,
como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras combinar las anulaciones de proyecto,
pila y por aplicación) con los valores secretos redactados por defecto. Admite
`--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Muestra los valores secretos en texto plano (solo `admin`; invoca `OmnitronDaemon.revealEnv` y registra una entrada en la pista de auditoría) |

## Daemons remotos {#remote-daemons}

Usa las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Elimina el registro |
| `omnitron remote list` | Lista los remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspecciona roles en ejecución, observaciones del propietario y procesos de aplicación por alias o UUID exacto de nodo registrado (pasa `--health` para incluir el estado de salud actual del daemon/aplicación con códigos de fallo acotados) |

## Operaciones de flota {#fleet-operations}

Agrega datos de todos los remotos (y del daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |
| `omnitron fleet list` | Lista los miembros de la flota con la frescura de los latidos y las revisiones activas de retención de ubicación |
| `omnitron fleet drain <member-id> [--apply]` | Previsualiza (por defecto) o coloca una retención de ubicación de punto final exacto; los procesos en ejecución permanecen activos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Previsualiza o borra una retención de ubicación cuando el miembro tiene un latido reciente (`<= 30s`) y la revisión coincidente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Previsualiza o borra una retención de ubicación en un miembro desconectado y lo marca como desconectado (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un grupo local de activos estáticos publicado previamente frente a los bytes fijados de solicitud y recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa una transición directa del sistema Linux y la vista previa guardada de arranque de reversión sin detener cargas de trabajo |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Dirige o inspecciona una transición del sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` requiere `--review <sha256>` del resumen de recibo aceptado de `runtime update status --journal` del host para reconciliar una instalación directa completada de forma independiente en un plan schema-5 no intentado |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sella una preparación directa de Linux no confirmada a través de un operador independiente verificado sin iniciar un reemplazo |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Completa o inspecciona una instalación de receptor pasivo sin resolver utilizando un inspector instalado independiente |
| `omnitron fleet rollout user-enrollment <file>` | Inspecciona en modo de solo lectura un gestor de usuarios de Linux inscrito antes de construir un `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Coloca o inspecciona un archivo de operador de gestor de usuarios de Linux revisado sin activación |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observa un gestor de usuarios de Linux registrado y devuelve un plan para su aprobación por separado |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entrega un plan revisado de gestor de usuarios a su destinatario registrado sin aplicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Ejecuta una sola vez (`execute`) u observa (`observe`) el comando exacto aprobado del gestor de usuarios |

Para un sistema Linux registrado, sigue [entrega y transición](./cluster.md#linux-system-delivery).
Para activos de aplicación, consulta [preparación y publicación de puerta de enlace](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, frescura de la concesión, época y operaciones delimitadas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Libera la concesión actual como administrador |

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
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializar o rotar de forma atómica `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de un secreto JSON del almacén `{ "user", "password" }` para [comprobaciones de estado JSON-RPC acotadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se conecta al controlador local activo seleccionado,
realiza una lectura del almacén, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) y
los tokens de credenciales ASCII imprimibles (rechazando `"`, `#`, `\` y `:` en `user`),
serializa los escritores concurrentes mediante un directorio de preparación `.{name}.pending` con permisos `0700`,
ejecuta `fsync` sobre el archivo y el directorio padre, y renombra de forma atómica `health.netrc`
en su ubicación definitiva. Rechaza enlaces simbólicos, enlaces duros, archivos no gestionados, modos/UID incorrectos o
tamaños > 4096 bytes; un escritor interrumpido deja `.{name}.pending` bloqueando nuevas
sincronizaciones hasta que el operador verifique la salida y limpie el directorio de preparación. Monte el directorio
padre en modo de solo lectura dentro del contenedor en lugar de enlazar directamente el archivo.

El daemon almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un daemon en ejecución es propietario
de las escrituras en el almacén. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omita el valor para introducirlo sin eco en un terminal, o proporciónelo desde una fuente
segura por stdin. La entrada está limitada a 64 KiB; se elimina un LF o CRLF final.
Se rechazan la entrada vacía y las fuentes posicionales/`--stdin` en conflicto. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los argumentos
del proceso pueden exponerlos. `secret get` imprime deliberadamente el valor; úselo
solo cuando esa salida sea intencionada.

Mantenga las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No incluya credenciales en archivos de código fuente,
paquetes de frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña del almacén, las copias de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través
del canal stdin SSH de Xec, en lugar de incrustar credenciales en argumentos de comandos.
El arrendamiento de despliegue existente sigue delimitando estas operaciones. La configuración del nodo
se materializa en archivos privados (`0600`) para que las aplicaciones puedan reiniciarse con independencia
del controlador; un administrador de ese host puede leerla. La salida de migración
utiliza el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspeccione su registro antes de decidir si volver a ejecutarlas.

## Despliegue {#deployment}

### Despliegue de proyecto — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ejecuta o bien un pipeline de despliegue registrado de un solo
paso (verificado contra `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar un recibo de despliegue](./releases.md#deployment-target)) o un reemplazo nativo
revisado de release inmutable:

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
anterior utiliza el mismo flujo de trabajo revisado con el ID anterior. Para un stack local,
consulte [Fijar un stack local](./releases.md#pin-a-local-stack).

`omnitron deploy app` y `omnitron rollback` se mantienen como rechazos: terminan
con código distinto de cero sin modificar aplicaciones porque su antigua ruta por aplicación no
podía instalar una versión solicitada ni restaurar un artefacto anterior. Las
mutaciones RPC correspondientes también se rechazan antes de realizar cambios en la base de datos o en los procesos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila el artefacto de una aplicación sin distribuirlo ni iniciarlo. Para compilar una release
con commits de origen, manifiestos y puertas de validación, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de servicios ocultos de Tor para cada contenedor de Tor en esta máquina,
o filtra por un `[project]` y `[stack]` concretos. Admite la opción global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestructura {#infrastructure}

Gestiona los contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según el `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisionar e iniciar todos los servicios de infraestructura |
| `omnitron infra down` | Eliminar los contenedores pertenecientes a la configuración independiente actual y conservar sus volúmenes. La opción heredada `--volumes` se rechaza. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeccionar este host, o resolver un stack registrado y mostrar sus contenedores locales o las observaciones remotas por nodo. [Leer el inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Ver los registros de uno o de todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abrir el shell PostgreSQL del stack local o ejecutar SQL una sola vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abrir el shell Redis del stack local o ejecutar un comando Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisar (`--dry-run`), ejecutar (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspeccionar (`--status`) migraciones a través del propietario registrado del stack (`OmnitronProject`); añada `--release <id> --ledger <file>` para migraciones de release local preparadas con registros por programa. Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulte [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrear los contenedores propios usando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utilice el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión a través del protocolo de ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización con Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validar sin conexión una definición JSON y su grafo de dependencias |
| `omnitron pipeline list` | Listar todos los pipelines |
| `omnitron pipeline show <id>` | Inspeccionar una definición y su revisión actual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crear una definición JSON o reemplazar su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persistir una solicitud revisada estable sin ejecutarla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reclamar e iniciar una vez una solicitud preparada |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continuar un punto de control revisado sin volver a ejecutar el trabajo completado |
| `omnitron pipeline reconcile <runId>` | Inspeccionar recibos de lanzamiento remotos sin despachar nuevo trabajo |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Leer la revisión actual y enviarla para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspeccionar pasos, intentos, estado, salida retenida y verificación opcional de recibos de shell |
| `omnitron pipeline cancel <runId>` | Solicitar la cancelación y esperar la ejecución propia |

Todos los métodos RPC de pipeline requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulte [Automatización con Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Realiza una copia de seguridad de una base de datos, o de cada base de datos de pila aprovisionada localmente si no se pasa argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de una pila |
| `omnitron backup full` | Recorre las bases de datos de las pilas, los buckets MinIO declarados, las claves de Tor y el estado del daemon en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, pila, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, `all` (todas las bases de datos) o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configura una
[exclusión de base de datos programada](./configuration.md#scheduled-database-exclusions)
en el daemon propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copia de seguridad manual. Su salida JSON incluye los valores cargados de
`scheduledDatabaseExclusions` y `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Usa el proyecto y la pila explícitos para las copias de seguridad de recursos. La infraestructura retenida
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El daemon verifica
la propiedad del contenedor y utiliza su ID inmutable. El índice de archivos registra el
proyecto, la pila y el bucket; una restauración rechaza un origen no disponible en lugar de
elegir otra pila. Los archivos heredados sin metadatos de origen requieren exactamente
un destino local elegible. Los archivos de objetos heredados hacen referencia al bucket `storage`.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

La creación y la restauración requieren permisos de administrador. Los clientes de la CLI y de Console comparten el
contrato Netron `OmnitronBackups`; `createArtifactBackup` acepta
`{ project, stack, kind: 'storage-objects', bucket }` o
`{ project, stack, kind: 'tor-keys' }`.

Una pasada `full` informa cada destino de forma independiente, incluidos los inventarios de buckets no declarados
y los fallos. Cubre los recursos aprovisionados en el daemon receptor;
no contacta automáticamente con daemons remotos. El inventario de buckets MinIO proviene
de los `buckets` declarados de la pila. La captura explícita de artefactos puede nombrar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos fluye a través del pipeline compartido de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en los
argumentos de comandos del host. Una instantánea se publica solo después de la transferencia y la validación
del archivo. Los cambios en el inventario durante la copia, los nombres de objetos no soportados y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Pon en reposo los escritores cuando se requiera consistencia de la aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilia el destino antes de reanudar los escritores.

Los volcados de bases de datos utilizan un archivo de almacenamiento provisional privado y un único plazo límite para el proceso local,
la compresión, las escrituras de archivos y la publicación. El presupuesto de transferencia predeterminado para bases de datos es de
30 minutos por volcado o restauración. Configúralo en cada daemon, tal como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
indica el archivo y la incertidumbre. Inspecciona esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite
confirme de manera duradera la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o
un fallo al eliminar el archivo conserva el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un estado de salida
distinto de cero en la CLI. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen los datos de diagnóstico faltantes de un índice vacío y aun así
muestran las pilas sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada fallida anteriormente
permanece como una advertencia en una consulta de estado por lo demás exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de bases de datos y
`databaseFreshness` (`source: 'postgres-index'`, que particiona las bases de datos PostgreSQL locales
inventariadas en `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, además de `unreachableStacks` y `inventoryIncomplete`,
también incluidos en `omnitron backup list`) junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto expirado es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos personales de inicio de `psql` y se detienen en el primer error
SQL. Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantén los escritores detenidos e
inspecciona el destino antes de decidir si restaurar de nuevo o recuperar de
otra manera.

La salida de un cliente Docker local no demuestra que su comando dentro del contenedor se haya
detenido. El pipeline informa la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este daemon;
las transferencias S3 y los archivos Tor tienen límites separados. Las anulaciones por base de datos y la
terminación verificada de ejecuciones dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operaciones existente
`OmnitronBackups`. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos separado en la CLI.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista los intentos de copia de seguridad y restauración sin finalizar. Con un UUID completo
lee ese intento, incluido su historial terminal. La inspección es de solo lectura.
La cancelación y la reconciliación requieren un administrador y la revisión exacta
que fue inspeccionada. Una revisión obsoleta falla sin obtener una más reciente ni
repetir la acción.

`reconcile` observa la misma ejecución; nunca repite un volcado ni una restauración.
`cancel` solicita al propietario detener ese intento y espera su confirmación acotada.
Una reconciliación exitosa puede devolver una copia de seguridad **fallida**: eso significa que se confirmó
la detención de su ejecución, no que se haya creado un archivo. Un resultado sin finalizar o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo completo
en el error JSON. Un intento no revisado conserva su reclamo de recurso. Ninguno de los dos comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos expirada lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lee su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución terminó. Un recibo `unknown` significa que el plazo límite
transcurrió y la ejecución aún necesita reconciliación. El UUID de operación vincula el
recibo al diagnóstico del daemon con la fase de transferencia y el conteo de bytes del archivo.
En compilaciones anteriores, consulta la pasada programada correspondiente o el error del daemon
cuando un recibo solo informa `BACKUP_FAILED`.

### Revisar una copia de seguridad desconocida {#backup-unknown-review}

**Disponible desde Omnitron 0.4.13.** Cuando la reconciliación del ejecutor no puede establecer el
resultado de una copia de seguridad de base de datos, un administrador puede usar `omnitron backup acknowledge`
para permitir una nueva copia de seguridad sin afirmar que la anterior tuvo éxito, falló o se detuvo:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

El comando registra el actor autenticado, el motivo, la marca de tiempo y la revisión revisada
en el recibo original. Su estado permanece en `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de almacenamiento provisional sin resolver
permanecen intactos. El ID de operación anterior no puede volver a ejecutarse. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución anterior se detuvo o está ausente.
El controlador rechaza la revisión mientras aún sea propietario del intento o esté preparando un
traspaso de tiempo de ejecución. `backup operations` continúa mostrando los intentos desconocidos revisados.

Un estado de salida cero confirma únicamente que la revisión se registró de forma confirmada. Tras una respuesta
interrumpida, inspecciona el recibo original en lugar de repetir la decisión con una
revisión más nueva. La cancelación y la reconciliación conservan sus propias comprobaciones de resultados.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios gestionados estén detenidos mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia de proceso nativo, y un tiempo de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepara
la ventana de mantenimiento y la reversión antes de usar esta ruta; el comando normal en línea
no requiere ningún apagado en un controlador compatible.

Una vez registrada una revisión, la selección de tiempo de ejecución, el reemplazo de backend y la recuperación
rechazan un controlador que no pueda preservar su historial y restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de la ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del daemon; no se ejecutan mientras el daemon está detenido.
La captura activa, la restauración y la retención programada bloquean el traspaso de backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a armar las programaciones persistidas.

Omnitron 0.4.9 también protege mediante cercado las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que la eliminación de archivos grandes no detiene
las llamadas RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes permanecen independientes. Una eliminación se confirma solo después de que sus archivos y la
entrada del índice se hayan eliminado. En caso de fallo, inspecciona el ID informado antes de reintentar:
los archivos pueden ya estar ausentes mientras el índice conserva una limpieza sin finalizar.
Listar nunca finaliza esa eliminación de forma implícita.

## Kubernetes {#kubernetes}

| Comando | Efecto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista los pods de Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala un despliegue |

## Nodos (máquinas de infraestructura) {#nodes-infrastructure-machines}

Registra máquinas físicas o virtuales para operaciones de flota y
despliegues remotos. Es diferente de `remote daemons`: los nodos son destinos SSH
que pueden ejecutar o no un daemon.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta las opciones a continuación) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker registrado. Requiere un administrador. |

Usa `omnitron --json node list` para la automatización de la flota. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene ninguna observación. El mismo comando funciona con controladores anteriores.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de comprobación de nodos pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Clasifica
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que los tiempos de espera agotados de SSH o las salidas mal formadas nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación con clave SSH, el registro de nodos guarda una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** (Conservar clave almacenada) para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una selección explícita de credenciales. Las claves en línea existentes se mueven al almacén durante el inicio. Si el almacén no está disponible, se conserva la credencial original para su recuperación y el controlador informa la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras
de origen retenidas con PostgreSQL usando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la transacción
de almacenamiento durable de Titan. El origen acepta la prueba solo después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` toma el valor predeterminado `1` y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye recuentos, filas de origen sin resolver y un objeto `continuation`.
Reanuda sus campos `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Después de un acuse de recibo fallido, vuelve a intentar con el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo más antiguo sin
entradas no verificadas responde sin realizar ninguna operación. Para un nodo más antiguo con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta código SSH
de forma silenciosa. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Opciones de `omnitron node add` {#omnitron-node-add-flags}

| Opción | Obligatorio | Valor predeterminado |
| ------ | ----------- | -------------------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Indicador de terminal oculto o lectura desde una tubería (pipe) |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, una terminal interactiva muestra una solicitud enmascarada: **Enter**
envía la contraseña o la frase de contraseña de la clave, y **Ctrl+C** cancela sin modificar el nodo.
Una tubería se lee hasta EOF; se elimina un LF/CRLF final, mientras que los espacios se conservan.
La entrada está limitada a 64 KiB. Los secretos nunca son argumentos de línea de comandos.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

En `node update`, el secreto pertenece al método de autenticación registrado del nodo a menos que
`--ssh-auth` lo cambie explícitamente. Por lo tanto, un nodo existente autenticado por clave recibe una frase de
contraseña de clave sin necesidad de repetir `--ssh-auth key`.

## Webapp (interfaz de Console) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándolo temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el daemon. El inicio utiliza
el socket de administrador local del daemon en servicio junto con sus puertos configurados y
su política de publicación. El estado y la detención inspeccionan Docker de forma independiente, por lo que un
backend con fallos no impide detener su Console. Una actualización de entorno de ejecución revisada y activa
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales de ciclo de vida utilizan bloqueo nativo de macOS/Linux.

Los cinco comandos admiten `--json` global. La salida de compilación incluye `distPath` y
`durationMs`; se captura la salida del subproceso del compilador. Start informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; stop informa `stopped` y
`autoStart`. Un valor `autoStart` nulo significa que no existía ninguna configuración de daemon guardada para
actualizar. Open espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició Console primero.

Los errores de ciclo de vida distinguen entre `outcome: "not-started"` (por ejemplo, el daemon
está ausente), `"unknown"` (la operación del contenedor falló y pudo haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero falló un paso posterior,
como abrir el navegador del sistema). Un resultado aplicado
no es una reversión. Inspecciona `omnitron --json webapp status` antes de volver a intentarlo.


## Base de conocimiento (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full]` | Reindexa la base de conocimiento (`--watch` es aceptado por el analizador sintáctico en `v0.4.48`, pero realiza una reindexación única y finaliza) |
| `omnitron kb status` | Estado y estadísticas del índice de la base de conocimiento |
| `omnitron kb query <question>` | Prueba una consulta contra la base de conocimiento |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0`  | Éxito |
| `1`  | Fallo general (daemon inaccesible, error de autorización/RPC, error de configuración, compuerta fallida o bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, discrepancia de suma de comprobación en `migrate verify`, `OmnitronCluster` no disponible en `cluster status` o evidencia incompleta en `stack diagnose` / `release status` |
| `130` | Interrumpido por `Ctrl+C` (`SIGINT`) |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige a jq para cualquier
  comprobación programable.
- **`omnitron logs my-app -f --grep error`** — acota el seguimiento en un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — observa la
  cadena JSON entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar lo que ya se está
  ejecutando evita inicios dobles accidentales.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con estilos; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del entorno de ejecución.
Consulta [Lanzamientos y verificación](./releases.md) para conocer los comandos de compilación, atestación,
transferencia en el almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales de los stacks, la
accesibilidad de los nodos y los recuentos de aplicaciones junto a sus últimos despliegues registrados.
`--json` incluye la misma evidencia. La salida `2` indica una respuesta incompleta,
incluida una identidad de lanzamiento actual no reportada; no debe tratarse como
«nada desplegado». `release list` y `show` describen los artefactos del controlador
y el historial de auditoría, no una afirmación de que esos artefactos se estén ejecutando actualmente.

`omnitron release status <project> --inspect-installed` agrega una inspección explícita de solo lectura
de los archivos retenidos, el arranque (bootstrap) y la compilación del framework informada de cada stack.
No reinicia aplicaciones ni modifica su evidencia de inicio. El SHA-256 y el recuento de bytes del archivo
identifican cada lanzamiento coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodos no disponibles permanecen visibles. JSON mantiene estos
resultados en `installed`, separados de los recibos de inicio verificados y del historial de auditoría.
Un arranque coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para los visualizadores y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y almacena su contraseña generada en la bóveda; `--show` y `--census` la inspeccionan. `--remove` requiere el ID de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Consulta directamente de forma predeterminada el bloqueo de mantenimiento de la pasarela (distinguiendo errores de transporte, canal de datos, comando y JSON sin leer el entorno del contenedor). `on --minutes 15` establece un bloqueo acotado y `off` lo libera (separando pasarelas detenidas de inspecciones de contenedor fallidas). Pasa `--user-hold <hex>` con `--json` (prohibiendo `--minutes`, fijado estrictamente a la versión remota seleccionada del stack y al destinatario inscrito) para las acciones de mantenimiento revisadas de par de usuarios `review`, `hold`, `verify` y `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un daemon remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones de Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits, arquitecturas, versiones de Node y resúmenes criptográficos del catálogo. Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la cualificación. `--stage` distribuye las compilaciones del catálogo coincidentes. `--apply` envía el plan después de que cada nodo quede cualificado. `--wait` sigue la cualificación o la activación. Usa `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización gestionada revisada del backend en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado (incluidos `Selection revision at preflight <N>` / `preflightSelectionRevision`) y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Comprueba un resultado incierto frente a la evidencia actual del nodo (usa `--superseded-by` al reconciliar frente a un commit sellado más reciente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega del sistema Linux inscrito, admisión/finalización del receptor, sellado de preparación y recuperación pasiva de barrera de etapa. Consulta [Entrega del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos de inscripción de solo lectura de user-manager de Linux, entrega de pares, vinculación de planes y transferencia residente de un solo uso. Consulta [Entrega del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserva grupos inmutables de recursos estáticos entre versiones en un nodo remoto o localmente (`--local`). Consulta [Grupos inmutables de recursos estáticos](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flujo de trabajo local de custodia por socket Unix para la aprobación bilateral Ed25519 + X25519 de vinculaciones de infraestructura heredadas. Consulta [Vinculaciones de infraestructura retenidas](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecciona las CLI de proveedores de Agent Studio instaladas localmente y la disponibilidad de los adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta un adaptador de suscripción local a un espacio de trabajo de proyecto o sala de planificación. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto de bóveda sin imprimir su valor. `--bytes` acepta entre 16 y 1024 (32 por defecto); `--encoding` acepta `base64`, `base64url` o `hex`. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves de la bóveda sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera un par de contraseña RPC y valor de autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Se rechazan las claves de configuración de credenciales. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines ambas opciones de cursor. `--limit` acepta entre 1 y 500 (50 por defecto). |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la política del proyecto antes de aplicar la limpieza.

Los recibos de planes de flota exponen las `backupOperations` de cada destino. La CLI y Console muestran sus IDs, revisiones y recursos antes de aplicar el plan. Los archivos completados permanecen disponibles. Un intento finalizado no requiere cancelación; los intentos activos nuevos o modificados requieren una nueva revisión. La reversión automática no tiene permiso para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado recuperar la activación de un paquete a partir de su recibo. Usa el recibo generado por la operación correspondiente; la recuperación no es una versión nueva ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente de los stacks de aplicaciones. Las operaciones basadas en manifiestos usan `expectedGeneration` para comprobaciones compare-and-swap, de modo que un plan obsoleto no pueda sobrescribir el estado de un propietario más reciente:

- `omnitron --json infra ingress configure <host.json>` — configuración única e inmutable del proxy del host
- `omnitron --json infra ingress status` — lee las generaciones configuradas y observadas, `ownerRevisions` y `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — comprobación de admisión de solo lectura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparación inmutable + `nginx -t` real (`nativeConfigValidated: true`, devuelve `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicación atómica por enlace simbólico + confirmación de loopback (admite `preparedOwnerRevision` y `takeover` heredado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — elimina un propietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — revierte un propietario usando `fromGeneration`, `expectedGeneration` y `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — revierte una transferencia de origen heredada inicial de secuencia 1 antes de que se una otro inquilino
- `omnitron --json infra ingress recover` — reconcilia un diario de publicación o toma de control interrumpido

Consulta [Ingress público propiedad del host](./infrastructure.md#host-owned-public-ingress) para conocer los esquemas de manifiesto y los requisitos previos de la toma de control.

Para una ventana de mantenimiento controlada, conserva los dominios, TLS y puertos reservados del propietario y usa `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta. Valida y aplica antes de modificar sus servicios o montajes estáticos. HTTPS devuelve `503`, `Retry-After: 60` y `Cache-Control: no-store`; los demás propietarios conservan sus rutas. Conserva la generación anterior y la revisión de propietario de mantenimiento para `infra ingress restore`. Abre el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad. Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento persiste entre reinicios del daemon hasta una publicación o restauración explícita.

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

Consulta [Acceso a Console](./access.md) para la entrada de contraseñas, la paginación de cuentas y los cambios de rol atómicos. Consulta [Espacio de trabajo SSH](./terminal.md) para los anclajes de host verificados independientemente, la propiedad de sesiones y la desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporciona `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos desde el daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o desde stdin |
| `omnitron access role` | Cambio de rol compare-and-swap y revocación de sesiones |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en la huella digital de un host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este llamador |
| `omnitron terminal close` | Cierra un terminal propio |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones comprobadas usan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulta [Espacio de trabajo de archivos](./files.md) para ver indicadores, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado de stack incluye un `stopOperation` duradero con confirmación por nodo. Una respuesta perdida no está confirmada y la CLI sale con error hasta que cada nodo requerido confirme la detención. Consulta [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops) para reintentos, vinculaciones de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
