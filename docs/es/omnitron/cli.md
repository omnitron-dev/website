---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Busca comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión usan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración
se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un
daemon en ejecución.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión de origen en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el de un paquete publicado.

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
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, propietario y guardián. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿La observación es reciente? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos indentadas para ver sus nombres, estados y PIDs. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está la aplicación lista para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y la versión. Un proceso en línea aún puede estar esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o procesos hijo. Trata `not reported` como evidencia faltante. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y las generaciones de aplicaciones devueltas.

## Inspeccionar un stack {#inspect-one-stack}

Elige una pregunta e introduce los nombres de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador.
Ejecuta tú mismo el comando resultante contra el controlador correspondiente.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comienza con una instantánea y luego espera dos observaciones saludables
de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de lanzamiento, publicación e infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta algún requisito previo, [inspecciona los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                                  |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime los indicadores de carga y el estilo  |
| `--version`                               | Imprime la versión de la CLI                                            |
| `--help`                                  | Ayuda por comando                                                       |

Los comandos que admiten `--json` devuelven un único resultado `{ "ok": true, "data": ... }`
por stdout; los errores usan `{ "ok": false, "error": ... }` por stderr. La salida para máquina
es un contrato de acción explícito. Los comandos no compatibles rechazan la opción **antes
de cargar o ejecutar su acción**, con código de salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Es posible que su operación se haya
completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones grandes de registros permanezcan completas
al redirigirse por tubería a otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del daemon** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Actualizaciones locales del entorno de ejecución** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **Supervisión del SO** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Compilaciones y publicaciones del controlador** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Admisión de publicaciones** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topología** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Ciclo de vida de la aplicación y vigilancia** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Información y sistema** | `list` (alias `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Escalado** | `scale` |
| **Diagnóstico y almacenamiento** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [entrega del sistema Linux](./cluster.md#linux-system-delivery), [preparación del gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Despliegue** | `deploy [project]`, `deploy build` |
| **Infraestructura e ingreso** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Pipelines** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Copia de seguridad** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso y archivos** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH y Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente las declaraciones
de dependencias de arranque en SQLite privado sin iniciar las aplicaciones. Requiere privilegios de administrador,
usa procesos lectores separados y acotados, y devuelve los fallos por aplicación mientras
conserva los últimos metadatos exitosos. Las lecturas del grafo siguen disponibles para los visualizadores.
Actualiza tras recompilar aplicaciones o dependencias; inspecciona los tiempos de origen/captura y las
advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras la publicación anterior está en ejecución. Consulta
[preparación de publicaciones locales](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` compara la política `capacity`
declarada del stack frente a las réplicas configuradas, listas y planificadas, y
opcionalmente prepara las adiciones elegibles en el borrador de topología.

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y
observada. `export` escribe JSON portable; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese objetivo. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma
predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` termina con código de salida 2 cuando la integridad es
desconocida o no coincide. `up` y `down` directos requieren una instalación independiente. Para un cambio de esquema en un controlador en clúster, usa el flujo de trabajo revisado de esquema de backend. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo del backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> [--from-check <file>] --check` valida un candidato y un artefacto de reversión. Sin `--check`, solo reemplaza un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes de la retirada; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado; puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pase `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no está disponible; `--check` nunca otorga el control, escribe recibos ni inicia un backend. Ejecutar una recuperación revisada (`--review <sha256>`) requiere un modo explícito: `--certified-source` (sin punto de control; para una instalación de usuario gestionada en macOS cuyo origen preparado y restaurado publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`), `--current-state` (sin punto de control) o `--certified-candidate` (que requiere tanto un `<checkpoint>` posicional como `--check` o `--review <sha256>`). Pasar `--review` con un `<checkpoint>` posicional simple sin `--certified-candidate` se rechaza para que una inspección no pueda ejecutar accidentalmente una recuperación.

`omnitron backend install <sealed-runtime>` copia una versión verificada en el almacenamiento permanente sin activación (emitiendo `receiverRetentionProtocol: 1` para instalaciones administrativas del receptor y el JSON `RuntimeCopyRefused` con `kind: 'runtime-copy-refused'` cuando las comprobaciones previas de reserva rechazan la operación antes de copiar). `omnitron backend installation [--recovery] --json` informa su selección de inicio, activación inconclusa y (con `--recovery`) los registros de recuperación. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución utilizan `backend upgrade`; confirma la selección después de alcanzar el estado listo y preserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de gestión independiente para la recuperación. Si una actualización anterior dejó al lanzador en una versión más antigua, ejecute `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza de forma atómica el lanzador bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza cualquier activación inconclusa. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa de artefactos del backend; los arranques y las transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instale el candidato y luego ejecute su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

El resultado identifica las versiones actual y propuesta, así como el alcance de la migración; pasar `--check-return <selected-sha256>` (incompatible con `--schema-plan`) verifica tanto los entornos de ejecución de despliegue como los de retorno, las migraciones bidireccionales y las vistas previas de infraestructura de arranque en frío en vivo en una sola inspección de solo lectura (`returnCheck`). Su JSON también informa `directPairRestartProtocol: 1` cuando se admite el reemplazo directo en frío A→C y `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) para aplicaciones gestionadas por controlador en servicios de usuario que necesitan una nueva entrega o una comprobación de recibo antes de un cambio de propietario. Puede ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un worker supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los workers inscritos y las instalaciones sin un rol gestionado comprobado comparan ambos registros. Las migraciones de worker modificadas requieren una transición de datos independiente. Una comprobación de selección en frío exitosa no establece compatibilidad con el propietario en vivo. Use `backend upgrade --check` para esa decisión.

La revisión del backend en caliente requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen criptográfico de configuración y los intentos exactos de respaldo. Al aplicar, solo se pueden cancelar esos intentos propios a través de sus revisiones de diario. El candidato aún valida el punto de control congelado antes de la retirada; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una nueva admisión en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y de local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes compatibles, `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` registra un plan de transición privado. `omnitron backend guardian apply <plan> [--check]` lo valida o lo aplica/reanuda manteniendo el propietario de ejecución y los procesos de aplicación. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo de migración compartido. Después de una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, comprobando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan exacto aplicado para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos externas y las transiciones locales del esquema de nodo.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Comprueba el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; no aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión de infraestructura ordinaria y puede rechazarla mientras otra operación permanezca sin resolver.

Use la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados por el propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend las informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar vivos los procesos de aplicación. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el arranque ordinario rechaza un recibo anómalo del mismo arranque. Conserve la evidencia del fallo y prepare un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios de sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporcione cada PID registrado previo al fallo de aplicación, worker y descendiente como una lista separada por comas, incluidos los procesos que no son de Node. El plan vincula los tiempos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando solo escribe registros privados de plan/sellado; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del antiguo propietario hayan muerto, que ambos servicios configurados estén detenidos, que los grupos de propiedad observados estén vacíos, que todos los tiempos de vida registrados hayan desaparecido y que los sockets de ejecución estén ausentes del kernel. Las observaciones desconocidas o incompletas, o cambios en la configuración, el diario, la sesión de arranque o el plan, rechazan la recuperación. Solo se puede eliminar un socket de propietario obsoleto demostrado. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no tienen una contención equivalente a cgroup: un proceso ya desvinculado y reasignado a otro padre que nunca se registró en esa cohorte no puede descubrirse de forma fiable. Incluya los descendientes registrados de forma independiente y audite el drenaje; no trate una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben tener éxito.

La barrera de arranque de macOS utiliza `kern.bootsessionuuid`, compartida con la inspección del tiempo de vida de los procesos. El texto histórico de `kern.boottime` puede variar mientras el mismo kernel sigue ejecutándose; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita una conciliación explícita incluso cuando su texto difiere. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo aptos para un arranque normal. Las identidades heredadas o malformadas de escritores de registros permanecen sin confirmar mientras su PID esté vivo; los diagnósticos explican la incertidumbre y la recuperación solo continúa una vez que se establece la muerte nativa.

Un propietario de reemplazo compatible consume el acuse de recibo una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux utiliza `flock`; macOS utiliza su `lockf` nativo. Node retiene el descriptor de archivo bloqueado después de que el auxiliar finalice; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro duradero de consumo también evita la repetición cuando falla la publicación final del acuse de recibo. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones contra otro proceso con el mismo UID del sistema de archivos.

Un arranque fallido requiere un plan nuevo y evidencia nativa nueva. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometa una reversión incondicional a un binario antiguo tras otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulte [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones locales del runtime {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación de artefactos nativos. `omnitron runtime update`
gestiona una transición revisada de la supervisión local, Console y los stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits ejecutables y compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de stacks, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una sola vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Indicar un digest también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni repetir una operación |
| `omnitron runtime update recover <digest>` | Libera una admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de proceso |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Previsualiza o reanuda aplicaciones aplazadas tras una actualización del runtime frente al digest de su plan registrado |
| `omnitron runtime update reserve` | Preasigna el contenedor de Console candidato sin detener los servicios en ejecución |
| `omnitron runtime update discard` | Libera una reserva de contenedor de Console sin usar registrada por esta instancia |

Establece `OMNITRON_UPDATE_PROGRESS=1` para emitir eventos de progreso delimitados por saltos de línea en
stderr durante `omnitron --json runtime update`. Para un alcance de desarrollo sin cambios
en una copia de trabajo limpia de Omnitron, `pnpm exec xec update local-auto --status`
inspecciona el recibo actual y `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
previsualiza o aplica el siguiente commit calificado mediante `local-sync` (reutilizando el
runtime instalado verificado y el plan preparado coincidente de un
`--dry-run` anterior cuando nada haya cambiado). Establece `OMNITRON_DEV_BUILD_ENV` para incluir en la lista de permitidos
variables de entorno adicionales del compilador en compilaciones locales reutilizables.

Para consultar el progreso durante una actualización local, ejecuta `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el recibo incluso mientras el demonio está detenido o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicita `omnitron --json runtime update status <digest>`.

Ejecuta Xec desde una copia de trabajo limpia de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revisa el alcance devuelto, las condiciones de disponibilidad y las limitaciones de recuperación antes de
aplicarla. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones listadas. Inspecciona
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya sirve el estado
revisado, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un runtime
verificado para el mismo commit y productor nativo de Node; una copia de trabajo modificada requiere
una nueva preparación. En la copia de trabajo de desarrollo, también descubre la compilación
de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba del sistema de archivos
local al proceso de su destino verificado. La reutilización comprueba la identidad, permisos,
propiedad y hora de cambio de cada entrada sin volver a leer el mismo contenido. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un proceso nuevo o una copia distinta verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes juntos. La instalación vacía a disco
hasta 16 archivos regulares juntos y luego los directorios después de sus descendientes. Cada
fase espera a su E/S admitida antes de devolver un fallo, y la instalación
se publica solo después de que la verificación y la durabilidad tengan éxito. Estos límites reducen
el trabajo en serie sin cambiar la admisión de copias de seguridad, estado en vivo ni reversión.

En compilaciones del repositorio de Omnitron que contengan `1ffcb13c`, `local-stage` devuelve el
recibo de instalación tan pronto como se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso separado recupera el directorio de
compilación temporal. Mantén la misma `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación, cualquier error y el estado del worker `automatic`
de limpieza posterior a la aceptación desde `$OMNITRON_HOME/runtime/accepted-cleanup.json`
(`queued | started | deferred | complete`, también expuesto como `cleanup` en
`xec update local-sync --status` y `xec update local-auto --status`;
el retiro automático libera referencias de rol obsoletas en
`runtime/local-updates/` solo a lo largo de una cadena ininterrumpida de traspasos de
propietario aceptados), o
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
para inspeccionar y retirar runtimes instalados sin referencias bajo
`$OMNITRON_HOME/runtime/releases/` (protegiendo las 5 versiones más recientes, árboles
modificados recientemente y referencias activas/de reversión/de Docker). Tras una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. Los commits locales limpios reutilizan un
árbol `node_modules` congelado y verificado bajo `.runtime-build.lock` (funcionando entre
copias de trabajo `pnpm exec` independientes, reutilizando enlaces sellados del espacio de trabajo para una única
exportación de subruta aditiva bajo `verifyDepsBeforeRun=error` estricto anidado, fallando
rápidamente antes de las lecturas de carga útil ante enlaces faltantes o enlaces duros externos, y leyendo
clones APFS en orden de escritura del almacén en macOS), y las comprobaciones de espacio de compilación
detectan automáticamente volúmenes de respaldo de imágenes de disco en macOS (aumenta el umbral mínimo de 1/64
de capacidad, limitado a 1–8 GiB, con `OMNITRON_DEV_CACHE_RESERVE_MIB`).
Los subcomandos auxiliares de actualización de Xec también incluyen `xec update revalidate`,
`xec update reattest`, `xec update deploy` (compatible tanto con systemd de Linux como con
políticas de gestor de usuario `kind: 'user'`), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(sella una preparación directa no confirmada mediante un operador verificado independiente),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(retira una entrada de diario `pending: 'prepare'` obsoleta tras una instalación directa
aceptada o una reubicación histórica verificada; nunca una aplicación incierta),
`xec update fetch <commit> ... --baseline-catalog <file>`
(separa las descargas de archivos de los bloqueos de lectura),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(genera un Pipeline de solo lectura que mide el uso de disco asignado en Linux),
`xec host-operator <commit> ... --user-pair`
(registra un archivo de gestor de usuario verificado en `$OMNITRON_HOME/user-pair-operators/<review>`),
y `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(reanuda una preparación de lanzamiento de GitHub interrumpida con descargas por rangos acotados).
El worker comprueba la identidad del directorio
y el bloqueo de compilación antes de la eliminación. El runtime instalado y el recibo de
actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura respecto al trabajo en ejecución. Su plan nombra exactamente
los intentos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar. Las restauraciones,
los resultados desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando la
admisión; nunca se tratan como una cancelación exitosa.

El estado de salud de la aplicación preparada sigue siendo el mínimo de aceptación durante la verificación
final. En `apply`, un estado de salud peor se rechaza antes de la admisión o de los cambios de
proceso; el plan revisado no se sustituye por una línea base más débil. Una mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de la aplicación,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Las vistas previas de infraestructura de arranque en frío validan las generaciones retenidas de la puerta de enlace de copias de trabajo del proyecto
y etiquetan los rechazos con códigos `issue` tipados
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`), de modo que un
servicio par no saludable o no verificado se notifica de forma distinta a la propia puerta de enlace
(y `probe-pending` en una asignación en vivo sin cambios puede estabilizarse dentro
del plazo de observación posterior al inicio).
Esto no hace que una rotación de workers sea compatible con un plan anterior. Consulta
[los límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. La comparación de su
intención de reinicio excluye únicamente las marcas de tiempo `loadedAt` del proyecto, de modo que recargar
definiciones idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa los roles, aplicaciones, salud, observadores de origen,
definiciones de lanzamiento retenidas, Console y contenedores nativos bajo un único plazo de 15 minutos.
Una observación de inicio o disponibilidad explícitamente pendiente puede estabilizarse dentro de ese
límite. Una intención modificada o una propiedad ajena provoca el rechazo inmediato. Una lectura perdida o una
observación vencida registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspecciona el recibo y reconcilia el estado completo
en servicio, o solicita la recuperación; ninguna de las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID informado. El mismo motivo aparece en
`receipt.error` cuando inspecciona la actualización sin conexión. Una observación `console`
puede identificar una publicación pendiente de Console. Una observación `applications` puede
nombrar la aplicación que espera una nueva generación de procesos.

Al aplicar el resumen revisado, primero se registra `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor de nginx
mientras la Console y las aplicaciones actuales siguen sirviendo. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El recibo registra cuándo
comenzó y finalizó la asignación en `consoleAllocation.target`. Una vez que la Console anterior
libera su dirección, el controlador inicia ese mismo contenedor y lee
su marca de compilación sobre HTTP. Una respuesta perdida de Docker se concilia contra el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor original de nginx aún conserva el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y retiene el inicio de las aplicaciones. El mismo error puede bloquear la recuperación
en esta compilación. Inspeccione el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida sobre HTTP antes de programar una
recuperación asistida por el operador. Conserve el contenedor existente y su configuración
hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor mantiene el
nombre público tras el apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a verificar una asignación
lista conserva el momento en que estuvo lista por primera vez.

En la admisión, el controlador pausa los nuevos respaldos y puede cancelar los intentos
inacabados listados en el plan. Un intento que ya finalizó se observa sin
volver a reproducirlo. A continuación, el controlador
requiere un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de respaldo o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo recibo
nativo de actualización antes de restaurar las programaciones y admitir efectos de respaldo. Las
programaciones guardadas se reanudan después de que se persiste `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras se mantiene la pausa, un único observador con ámbito vuelve a verificar el
recibo después de un segundo. Nunca borra reclamaciones de respaldo desconocidas ni sobrescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el resumen/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación
perdida deja `draining` en el recibo. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque revisado del stack, a menos que cada stack
ya tenga la revisión exacta guardada de preservación de infraestructura. Instalar un nuevo
candidato no agrega esta capacidad al runtime anterior. Para una instalación
anterior, primero verifique una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, prepare `local-sync` nuevamente.
El paso solo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y retiene el backend actualizado para la reversión del propietario.
Consulte [transferencia de backend](./backend-handoff.md) para conocer su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una instantánea
verificada del sistema de archivos (`RuntimeArtifact`) y acepta una función de devolución de llamada opcional `readDetails`
ejecutada entre la verificación del resumen y la comprobación final de frescura de una sola
pasada. Una instantánea modificada invalida la
prueba; no es una autorización duradera para ejecutar o activar.

## Trazar un despliegue {#trace-a-deployment}

Abra **Projects → Deployments** y seleccione el stack de destino. Haga coincidir el ID de lanzamiento y el destinatario con la operación que está siguiendo. Una transferencia completada solo confirma la entrega. Verifique el lanzamiento y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilar | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revise su archivo de salida antes de guardarlo. |
| Inspeccionar | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantenga la salida privada. Use `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` utiliza la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado en esa copia privada. |
| Probar un retorno después de escrituras | `omnitron stack plan-recovery <project> <stack> <release>` produce una definición vinculada al lanzamiento de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Verificar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revise sus bloqueadores antes de detener nada. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspeccione la ejecución original con `omnitron pipeline reconcile <runId>`. La conciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarle si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirme las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporcione el `--release`, el resumen `--manifest` y el `--node-id` originales. Esto verifica las aplicaciones en ejecución sin lanzar otra copia.
- Para una detención completa, **confirme la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haga coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas después de que fallara un prerrequisito. Verifique la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, use `omnitron fleet rollout inspect-stage-fence <node>` con un inspector calificado. El comando correspondiente para el administrador de Linux es `omnitron service inspect-stage-fence`. Conserve la observación y verifique el host y la evidencia de reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador inactivo y su concesión. Retire únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserve su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente
`omnitron.config.ts` en el directorio de trabajo actual o en cualquier
directorio superior.

| Opción                       | Efecto                                                |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                 |
| `-p, --project <name>`       | Nombre inicial del proyecto (predeterminado: detección automática desde CWD) |
| `-f, --foreground`           | Ejecuta el daemon conectado al terminal o al supervisor |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker  |
| `--no-watch`                 | Desactiva la vigilancia de archivos en todo el daemon |
| `--master`                   | Primera ejecución: configura como maestro en un clúster |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección del maestro opcional |
| `--webapp` / `--no-webapp`   | Alterna el inicio automático de la interfaz de consola |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa atendiendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa de ese estado y regresa sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon: detiene ordenadamente cada proyecto gestionado, stack y
contenedor de infraestructura perteneciente a esta instalación independiente. Admite la opción global
`--json` y termina con un código distinto de cero si el apagado falla o no se puede contactar con el daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los trabajos activos y en cola,
y la compatibilidad con la publicación en almacenamiento compartido. Admite `--json` para puertas de CI o
pipelines.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, opcionalmente restringidos a un `[project]` registrado.
Admite `--json` para clientes de agente o de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un trabajo de compilación específico por su ID, incluidas sus puertas, el progreso y el último error.
Pase `--follow` para observar las transiciones de fase hasta que el trabajo se estabilice; admite
`--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por su ID sin afectar a las ranuras ocupadas por
otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para un stack local o remoto utilizando el
mismo método de solo lectura que el diálogo de despliegue de Console. Admite `--json` y
termina con un código distinto de cero si es rechazada.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación sobre el mismo propietario y contenedores retenidos |
| `--add-application <name>` | Con `--infrastructure preserve`, revisa la adición de una aplicación independiente (sin dependencias de inicio ni migraciones) en un receptor que admita `stoppedStackReconciliation` |
| `--return-expansion <digest>` | Con `--infrastructure preserve`, revisa el retorno desde una expansión de una sola aplicación (pase la revisión resultante a `stack start --deployment-review <digest>`) |
| `--prepared <digest>` | Vuelve a comprobar un origen de reemplazo preparado exacto |
| `--recovery-release <id>` | Revisa un release de retorno calificado para escrituras en el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de calificación nativa para el release de recuperación |
| `--recovery-probe <commit>` | Commit de Git completo de la sonda de recuperación de aplicación calificada |
| `--first-write` | Inspecciona las aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. El código de salida `0` significa accesible;
un código distinto de cero significa que el daemon está detenido o inaccesible. Admite `--json`.

### `omnitron kill` {#omnitron-kill}

Fuerza la terminación del proceso del daemon local cuando `omnitron down` no responde. No
realiza un drenado ordenado de las aplicaciones; inspeccione después los procesos en ejecución y los recibos del
propietario.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente,
el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa
el backend. En modo acoplado, el daemon también es propietario de los procesos de las aplicaciones, por lo que su
fallo puede interrumpirlas. La supervisión del sistema operativo y la supervisión de aplicaciones tienen
responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes de propietario y backend sin detener los procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par systemd dedicado. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Lee ambas vistas previas del tiempo de ejecución retenidas bajo la identidad de servicio dedicada de Linux. |
| `omnitron service system-transition <operation>` | Supervisa una transición revisada del par systemd (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); `--recovery-review` también acepta el SHA-256 de un `prepared.json` anterior al reemplazar un operador directo incompatible rechazado (el comando oculto `omnitron service system-seal` sella una preparación directa sin confirmar). |
| `omnitron service receiver-completion --request <base64url>` | Completa una instalación de receptor pasivo sin resolver a partir de su origen verificado retenido mediante un inspector independiente sin volver a reproducir la subida. |
| `omnitron service receiver-retention --request <base64url>` | Retira únicamente los archivos duplicados verificados `source/` y `runtime.tgz` de una etapa anterior de receptor pasivo tras una instalación sucesora ordinaria. |
| `omnitron service user-enrollment --request <input>` | Inspección de solo lectura de la inscripción del gestor de usuarios de Linux (requiere `--json`; no emite ningún desafío de concesión ni mutación). |
| `omnitron service user-operator <operation> --review <digest>` | Recibe o inspecciona un operador calificado e inactivo del gestor de usuarios de Linux (`inbox`, `place`, `inspect`) bajo la concesión activa de Fleet. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Prepara una propuesta del gestor de usuarios de Linux bajo la concesión activa de Fleet sin emitir ninguna mutación. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Vincula un operador verificado y un plan de usuario de Fleet en el host inscrito (o inspecciona la aprobación retenida). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Ejecuta una vez (`execute`) u observa (`observe`) el comando exacto aprobado del gestor de usuarios bajo la concesión activa de Fleet (el trabajador oculto `omnitron service user-pair-maintenance --selector <hex>` gestiona las retenciones de puerta de enlace revisadas). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Inspecciona o recupera una barrera de preparación pasiva heredada durante una transición de entrega del sistema Linux |
| `omnitron service recover-installation` | Inspecciona o recupera una instalación de servicio del sistema operativo interrumpida |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando el servicio y qué informa |

La preparación asigna por defecto ambos roles al tiempo de ejecución sellado seleccionado. `--owner-runtime`
selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable
nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instale
con el mismo hash de propietario, el hash de backend seleccionado y el alcance de servicio después del apagado
revisado. Repita `service install --prepare` mientras esté detenido para revisar distintos
roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de
ejecución, alcance y servicios nativos; su entorno privado validado se conserva
con exactitud, incluidos los secretos ausentes del shell actual. Los registros guardados no válidos
rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de
operación del tiempo de ejecución y requiere procesos detenidos y servicios nativos en reposo; la sola
ausencia de un PID no es suficiente. No detiene servicios, ni elige una alternativa ni
actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend utilizan `backend upgrade` y conservan
el propietario actual.

| Plataforma | Alcance (`--scope user\|system`) | Qué se escribe |
| ---------- | -------------------------------- | -------------- |
| macOS | `user` (predeterminado para maestro) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (+ `dev.omnitron.owner.plist` en modo residente) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |
| Linux | `system` (predeterminado para esclavo) | `/etc/systemd/system/omnitron-daemon.service` (+ `omnitron-owner.service` en modo residente) |

**Los reinicios ocurren solo ante fallos**, por lo que `up` y `down` conservan su significado
original. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un
fallo inesperado o un `SIGKILL` sale de forma anómala y se vuelve a iniciar
(`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure`
en systemd). Instalar el servicio no le priva de `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que `omnitron up`
bifurca —una única ruta de código del daemon con dos lanzadores— y ese punto de
entrada mantiene una protección de PID de instancia única, de modo que ambos nunca pueden
enlazarse simultáneamente.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación desde código fuente actualiza sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquetes reparada se vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC solo informan éxito para las aplicaciones confirmadas en línea; inspeccione un lanzamiento fallido o en curso antes de reintentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Preparar el hook de pnpm del espacio de trabajo consumidor y el archivo de bloqueo de distribución |
| `omnitron sdk dev [checkout]` | Seleccionar un SDK local y observar sus cambios; `--stack <name>` habilita la actualización de las aplicaciones locales observadas; `--reuse-only <digest>` reutiliza una compilación verificada sin volver a compilar |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compilar el SDK, iniciar un árbol de trabajo local detenido sobre infraestructura revisada y continuar observando cambios. Agregue `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>] [--explain]` | Verificar las importaciones y mostrar la fuente activa. Para un stack, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. `--explain` ejecuta un diagnóstico sin conexión de los metadatos del registro local, la revisión/árbol del checkout, el archivo de bloqueo/entradas, las versiones resueltas del SDK y `previous.identity` (`device-changed-without-uuid`; los nuevos recibos de macOS vinculan el UUID del volumen APFS + inodo) sin contactar al propietario (`admission: "not-checked"`). Admite la opción global `--json`. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Confirmar un lanzamiento `preserve` nuevo (o un cambio restringido a los `staticCheckoutFiles` declarados) sobre un SDK de registro aceptado sin cambios y sin tocar otros stacks. Acepta identificadores de commit del consumidor completos en minúsculas SHA-1 (40 hex) o SHA-256 (64 hex) que coincidan con el formato de objetos del repositorio. |
| `omnitron sdk prepare [checkout] --check` | Comprobar si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omita `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspeccionar un lanzamiento de SDK registrado frente al propietario. Omita `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisar los archivos actuales. `--review <digest>` acepta el estado revisado y mantiene el intento incierto anterior en el historial. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Restaurar o preparar una transición revisada de SDK de registro congelado con artefactos explícitos de reversión (verificando los identificadores completos de objetos del consumidor SHA-1/SHA-256; en una primera transición sin recibo de SDK previo, puede conservar un parche exacto confirmado de `@omnitron-dev/prism` para reversión bajo `plan.before.rollbackPatch`; establezca `OMNITRON_SDK_INSPECTION_PNPM` en una ruta absoluta a un binario de pnpm al inspeccionar un proyecto local par que fije una versión distinta de pnpm) |
| `omnitron sdk vendored` | Restaurar los archivos comprimidos del SDK confirmados en el repositorio y verificar la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaurar los bytes retenidos del SDK y los enlaces de dependencias sin volver a compilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantenga ese comando en ejecución o reanúdelo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y
aplicaciones fuente detenidas. Con `--stack`, también comprueba el stack local indicado.
Rechaza sobrescribir ediciones no relacionadas o salidas cuya propiedad no se registró
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces;
no reinicia aplicaciones ni certifica su disponibilidad. Inspeccione `sdk status`
y el estado del stack revisado antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de compilación
de Turbo, el productor nativo de Node y los resúmenes de salida. Solo informa una compilación
actualizada cuando coinciden con el punto de control de compilación guardado. Las fuentes o dependencias
modificadas, una compilación incompleta o un punto de control anterior requieren `sdk dev` para volver a compilar;
la inspección nunca instala, compila ni reinicia aplicaciones.

Para un stack que ejecuta una instalación confirmada de SDK desde registro, `sdk status --stack`
también verifica las nuevas generaciones de aplicaciones producidas por una cadena de actualizaciones
de tiempo de ejecución `local-sync` aceptadas (utilizando la línea base de solo lectura `registrySdk`
adjuntada por `runtime update prepare` cuando un `registeredPath` enlazado se resuelve a
su `root` físico y las generaciones en servicio, el ID de propietario, el ID de detención retenido y el
inventario coinciden entre preparar, admitir, restaurar y aceptar). `registrySdk` es únicamente
evidencia de línea base para `sdk status --stack` — nunca muta los recibos de instalación
ni autoriza la selección, recuperación, reconciliación o migración del SDK, y
no puede ser emitido por un plan abortado, una reversión, un inicio/detención simple,
`preservationRenewal` o un checkout modificado. Durante la retención del SDK, las líneas de progreso
informan los archivos regulares completados, los enlaces simbólicos y los MiB lógicos como máximo una vez
cada 2 segundos (y una vez en `verify`).

La observación del SDK utiliza Xec Loader para supervisar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declare las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no admitidas o sin acotar producen un error explícito. Los guardados atómicos se detectan, los cambios se fusionan y las modificaciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no activan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa se estabilice.
Consulte [desarrollo local de SDK y despliegues de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con muchos stacks con nombre. Registre el repositorio
una vez; las configuraciones de subdirectorios aportan stacks a ese propietario. Consulte
[proyectos y stacks](./projects.md) para ver la composición y consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registrar un repositorio una vez |
| `omnitron project configuration list <project>` | Listar las fuentes de configuración pertenecientes al proyecto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importar cada stack de origen; la opción `--registration` conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaurar una fuente importada como un registro independiente sin reiniciar aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite la opción global `--json` |
| `omnitron project list` (alias `proj list`) | Listar los proyectos registrados |
| `omnitron project remove <name>` | Anular el registro (no elimina archivos) |
| `omnitron project scan` | Analizar los arranques de las aplicaciones e informar sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores
habituales: `dev`, `staging`, `prod`). Los stacks delimitan los despliegues y
la infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuevo stack (`-t, --type local\|remote\|cluster`, valor predeterminado `local`; `-a, --apps` nombres separados por comas o `all`, valor predeterminado `all`) |
| `omnitron stack delete <project> <stack>` | Elimina un stack |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Estado por aplicación dentro del stack (y espera opcional de confirmación del despliegue remoto) |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluidos su ID de operación y cualquier ID de release |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | Vista previa o confirmación de administrador de [observaciones de contenedores preservados](#revalidate-local) (`--checkout-restart` enlaza con un backend local anterior a la recuperación tras reinicio de la pasarela del checkout). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Vista previa o confirmación de administrador de una [recarga de Lua de la pasarela local](#reload-local-gateway) en un stack local en ejecución basado en el árbol de trabajo con contenedores preservados (`--revalidate` realiza comprobaciones después de un reinicio de Docker). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Revisa un cambio en la pasarela local tras un arranque en frío sin iniciar aplicaciones.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Obtiene una release faltante del almacén configurado, comprueba la admisión del destino y prepara los archivos en un stack local o remoto |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Inicia el stack. Una release explícita se convierte en la selección local duradera y los inicios posteriores la reutilizan. Con `--infrastructure preserve`, `--add-application` / `--return-expansion` aplican o revierten una expansión de una sola aplicación. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia un stack local detenido desde su código fuente registrado y borra su selección de release. Los stacks exclusivos de release rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanuda la release retenida en los nodos tras una detención confirmada del clúster. Los resultados parciales y no confirmados finalizan con código distinto de cero. Inspeccione cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Inspecciona cada destino con `--dry-run`. El modo predeterminado detiene aplicaciones y contenedores, conservando los volúmenes. Añada `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y la propiedad. Use el mismo modo y digest para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Muestra detalles del entorno de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también deshabilita la reanudación
automática de aplicaciones y preserva la release seleccionada. Un reinicio del backend
o del propietario no vuelve a iniciarla; utilice un `stack start` explícito. Ambos modos
de detención comparten los mismos permisos, revisión, barrera de ejecución y recibos por
nodo. Un nodo remoto heredado que no pueda confirmar la retención bloquea la preparación
en lugar de recibir un respaldo destructivo. Consulte [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops).

### Después de un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura,
una asignación retenida y una aprobación de inicio con preservación existente.

```bash
omnitron --json stack revalidate sample dev
```

Compare el proyecto, el stack, los IDs de contenedor y los cambios en la vista previa.
Inspeccione `data.launch` antes de decidir si confirmar.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación utilizando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónelo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pase el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto vuelve a inspeccionar
los contenedores. Un contenedor de reemplazo o un cambio en el propietario, la configuración
o el enlace de entrada bloquea la confirmación. Ninguno de los pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una release ni ejecuta migraciones.

### Recargar un módulo Lua de la pasarela local {#reload-local-gateway}

En un stack local en ejecución basado en el árbol de trabajo, de propiedad independiente
y con un contenedor de pasarela preservado, un administrador puede revisar y recargar un
único archivo `lua/*.lua` existente (modo `0644`) modificado entre dos commits de Git
distintos de 40 caracteres sin detener aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde objetos de Git locales, verifica que HEAD, el
índice de Git y los archivos montados en vivo coincidan con `--to`, valida los cuatro
montajes de solo lectura de la pasarela (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga confirmada previamente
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
espera a los trabajadores de reemplazo bajo el mismo proceso maestro y renueva la aprobación
de inicio guardada solo cuando `launch` es `renew`. Si el acuse de recibo RPC se pierde
durante la confirmación, la CLI finaliza con código distinto de cero con `outcome: "unknown"`
y no reintenta automáticamente; inspeccione el stack y vuelva a obtener la vista previa antes de realizar otra acción.

Para un stack local deshabilitado, utilice `--retained-stop <uuid>` con la detención `--keep-infrastructure` completada actual (una detención de pasarela en frío donde no se ejecuta ningún monitor de infraestructura activo establece `coldGateway: true` en `stack stop --keep-infrastructure --dry-run` y requiere confirmación independiente del inventario más un `--review <digest>` explícito, registrando `retainedGatewaySha256`). `--revalidate` y `--retained-stop` son mutuamente excluyentes, y `--retained-stop` debe ser un UUID v4 en minúsculas. Compruebe cada ID de contenedor retenido, la hora de inicio y el hash de Lua. Mantenga los mismos commits y el UUID de detención al añadir `--review <digest>`. La vista previa y la confirmación notifican `savedStart: null` y `launch: "separate-review-required"`. Las aplicaciones permanecen detenidas. El recibo de la pasarela no autoriza un SDK, una copia de seguridad ni una migración de base de datos.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una release retenida, inspeccione el inicio con preservación antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la detención revisada, utilice el digest devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión de la release y la evidencia
de infraestructura nativa. Omite el aprovisionamiento, la configuración inicial, las
migraciones, las cargas estáticas y el aprovisionamiento del entorno; cualquier discrepancia
rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta instalada puede
invalidar el digest anterior, lo que requiere una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación.
Un inicio normal o un inicio automático no pueden sustituirla silenciosamente por una
reconciliación. La opción explícita `--infrastructure reconcile` es una operación de
aprovisionamiento, configuración inicial y migración que se revisa por separado. Consulte
[propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership) para
conocer los límites de responsabilidad.

Antes de un primer inicio o después de cambiar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** dentro de Console. El JSON incluye
`checkedAt`, `durationMs`, `status`, comprobaciones estructuradas `checks` y cobertura
`deferred` explícita. El código de salida `0` significa que se superaron las comprobaciones
de requisitos previos, posiblemente con creaciones o descargas planificadas; `1` significa
que se encontraron bloqueos; `2` significa que la evidencia está incompleta o la solicitud
falló. Una comprobación de requisitos previos satisfactoria no certifica las migraciones
de base de datos ni el inicio de las aplicaciones. No se realiza ningún aprovisionamiento
ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de los contenedores,
cambios de especificación, estado de salud, disponibilidad de imágenes y volúmenes con
nombre, montajes bind y conflictos de puertos en el host. Las comprobaciones en hosts
remotos de destino permanecen explícitamente incompletas; `infra inspect` y `node check`
aportan evidencia complementaria. La configuración del proyecto es la configuración cargada
por el demonio; recárguela después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lee la configuración pública del host y los digests de las unidades para la release y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestigua una configuración privada instalada y autoriza una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala las configuraciones de host revisadas utilizando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Verifica las subdirecciones emitidas de la mainnet de Monero frente a una cartera usando huellas digitales con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Revisa la release y el destinatario de un stack detenido. Pasar el digest devuelto a `--review` registra esa ubicación (confirme los lanzamientos con `stack confirm-start --journal-run <ids...>`). |

Una decisión de ubicación identifica el destino. Verifique la salud del entorno de ejecución y los datos de la aplicación después del lanzamiento. [Ciclo de vida de las releases](./releases.md)

## Ciclo de vida de la aplicación {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Use `omnitron watch status <app>` para inspeccionar su registro (imprimiendo `Source build <state> · attempt <N> · accepted <N|none>` cuando está presente), `omnitron watch suspend <app>` para pausarlo mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro ante cambios futuros.

Estos comandos aceptan un argumento `[app]`. Sin especificar una aplicación,
operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` emiten únicamente salida de texto y rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Use `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Iniciar una aplicación específica a través del daemon en ejecución. Un inicio a nivel de toda la flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detener las aplicaciones seleccionadas. Pase `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recargar secuencialmente los procesos hijos supervisados de una aplicación bootstrap específica, deteniéndose ante el primer fallo de un hijo, cambio de identidad o tiempo de espera de salud de 30 segundos. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Use un nombre completo de aplicación como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de recargar un proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, start y restart aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre especificado no puede comunicarse con el daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Use `omnitron stop all` para dirigirse a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Confirme siempre el estado observado de la aplicación con `omnitron list --json` después de un mensaje de daemon no disponible o de una conexión interrumpida en lugar de reintentar a ciegas. Use `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre específico controla el grupo de procesos actual; **no** persiste
una exclusión de aplicación en un stack habilitado. Un inicio de stack posterior o una
recuperación de arranque puede volver a iniciar esa aplicación. No utilice un recibo de
detención exitoso como garantía de que un puerto o una identidad de carga de trabajo
permanecerá disponible para un reemplazo. `stack stop` registra una intención duradera
para **todo el stack**; no sustituye la exclusión de una aplicación mientras sus
aplicaciones hermanas permanecen activas. El
[contrato de propietario con alcance definido](./backend-handoff.md#owner-compatibility) proporciona el
aislamiento de bajo nivel, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por cada proceso de la topología |
| `omnitron status` | Resumen general del daemon (aplicaciones, tiempo de actividad, líder, infraestructura) |
| `omnitron config [--json]` | Imprimir la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribir una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualizar las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribir una configuración vacía de aplicación y stack para su registro. |

Cancelar la solicitud de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con el estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para una nueva [plantilla inicial de proyecto](./projects.md#choose-a-project). Para espacios de trabajo existentes, siga la [guía de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas secundarias de `omnitron list`.** Cada fila con sangría es
una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan
algo que un único número no puede indicar.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios
procesos y la fila muestra uno de sus PID, por lo que también imprime
su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento
difiere de lo que declara la topología, se muestra como `×1/2` en
amarillo; `doctor` informa de esa misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando no se contabilizan los reinicios de esa fila.
El supervisor mantiene un recuento de reinicios por proceso hijo, y un pool no es un
hijo del supervisor, por lo que para una fila de pool la respuesta precisa es que no
se realiza seguimiento. `0` haría que «nunca reiniciado» y «no contabilizado»
parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID muestra la fila,
no el de la aplicación. Un proceso hijo que se reinició hace una hora dentro de una
aplicación que lleva una semana activa mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que **System** en la Consola. Un nodo específico se consulta a través de la malla autenticada. El JSON incluye el destino, los tiempos de recolección, la integridad y la instantánea completa. Inspeccione `snapshot.unanswered` para detectar fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de un stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, todas las aplicaciones informadas en línea y que no falte ninguna infraestructura ni nodo. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado en el transporte deja el resultado sin confirmar. Inspeccione el stack y el historial de despliegues antes de repetir la solicitud.

## Monitoreo {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián del backend. Consulte [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros en tiempo real. Omita `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmitir nuevas entradas |
| `-n, --lines <N>` | Mostrar las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Use `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtrar por expresión regular del mensaje |
| `--file` | Leer desde archivos de registro (respaldo automático cuando el daemon está desconectado) |
| `--status` | Mostrar el estado de captura local, cola duradera y confirmación en base de datos |
| `--node <name-or-id>` | Leer registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Use el identificador completo de la aplicación para diagnósticos de producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o un prefijo de ID único a través del registro y utiliza
el mismo contrato `OmnitronLogs.streamLogs` que la Consola. `--node` y `--file`
son mutuamente excluyentes. Omita `--node` para la máquina local. La salida JSON registra
el origen y el nodo; un resultado vacío no implica que no haya ocurrido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel interactivo de terminal que muestra en vivo el estado por proceso, CPU, memoria RSS
y recuento de reinicios. Presione `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del daemon y de la aplicación a partir de los indicadores de `titan-health`.
Omita `[app]` para obtener el resumen completo del daemon; admite `--json` y finaliza con un código distinto de cero
cuando el estado general es degradado o no saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de CPU actual, memoria, latencia, contadores RPC y confirmación del almacenamiento
de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspeccionar esperas agregadas, contadores de tablas, `databaseBytes` de toda la base de datos, tamaños de relaciones (`metrics_samples`, `logs`, `sync_ingested`) y tamaños/escaneos de índices de `metrics_samples` utilizando el perfil local de PostgreSQL del plano de control |

### `omnitron telemetry reset` {#telemetry-reset}

Los administradores pueden restablecer las métricas y los registros operativos por separado en la CLI o en la Consola.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Los administradores pueden previsualizar el tamaño del historial seleccionado con `--dry-run` (la opción predeterminada). `--scope` acepta `metrics`, `logs` o `both`. `--review` y `--receipt` requieren un UUID v4 en minúsculas y no pueden combinarse entre sí ni con `--dry-run`; las banderas duplicadas `--scope`, `--review` o `--receipt` y los argumentos posicionales adicionales son rechazados. Un restablecimiento elimina permanentemente ese historial para todas las aplicaciones en la base de datos PostgreSQL del controlador (`public.metrics_samples` y/o `public.logs`), incluidas las copias sincronizadas. Los registros de auditoría, los recibos de sincronización, los archivos de registro, las copias de seguridad y las bases de datos remotas permanecen intactos. Las entradas en cola o nuevas pueden aparecer después del restablecimiento.

Confirme una vez con `--review <uuid>` en la misma sesión y alcance dentro de los dos minutos. Los fallos de validación previos al inicio informan `outcome: "not-started"`. Si se pierde la respuesta de confirmación, la CLI finaliza con el estado `1` y devuelve `{ scope, outcome: "unknown", receiptCommand }`; inspeccione `--receipt <uuid>` con el mismo alcance en lugar de repetir el restablecimiento.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud informada por la aplicación, la disponibilidad declarada (readiness) y la disponibilidad HTTP/TCP.
Un proceso activo o un HTTP 200 no pueden anular una comprobación fallida de la aplicación. Sin un
nombre de aplicación, incluye cada aplicación local y la infraestructura declarada del stack.

Use `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto
el modo legible por humanos como el modo JSON finalizan con el estado 1 cuando alguna comprobación está degradada o no es saludable;
la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea contenedores Docker locales y hosts SSH registrados a través de
`OmnitronDiscovery.scanAll` para detectar procesos y contenedores gestionados por Omnitron
que aún no están registrados. Resulta útil al adoptar una flota existente.

## Escalamiento {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del
proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no pueden redimensionarse.
El recuento debe ser un entero seguro positivo. Un pool fijo acepta desde 1 hasta su
`maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado).
Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su
máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto modifica la pertenencia en tiempo de ejecución hasta el reinicio. No reescribe la configuración
de la aplicación; el reinicio restaura el tamaño declarado y el escalamiento automático permanece
activo. El resultado informa el recuento observado del pool seleccionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` devuelve la solicitud,
la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota el tiempo de espera o
su resultado es desconocido, inspeccione ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud
sin modificar la aplicación. Actualizar únicamente el backend no añade esta
capacidad a un propietario en ejecución.

## Diagnóstico {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una pasada por toda la instalación que informa sobre los problemas junto con la evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del daemon, porque un daemon cuyo esquema haya desaparecido sigue respondiendo a las RPC perfectamente.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que proviene, por lo que esta tabla es la misma lista que utiliza la salida:

| Área | Qué analiza |
| ---- | ----------- |
| `daemon` | Si responde, qué tan rápido lo hace, si se reinició recientemente y si está agregando métricas |
| `app` | Las aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de RAID o NVMe en Linux. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, la frescura de sus sondas nativas (`infra.health-probe`), márgenes de capacidad de almacenamiento/MinIO y cobertura de políticas de trabajos (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), sus puertos publicados y contenedores desvinculados del stack |
| `db` | Alcanzabilidad, las tablas que necesita el daemon, migraciones pendientes y tamaño/hinchazón de tablas en `public.logs` y `public.metrics_samples` (incluida la antigüedad de la fila más antigua y orientación para previsualizar `omnitron telemetry reset --scope <metrics\|logs> --dry-run`) |
| `build` | Código fuente más reciente que su salida de compilación, código fuente nunca compilado y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si se está sirviendo la consola y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición que domina sin que ningún mensaje individual lo haga; líneas almacenadas dos veces; una operación reintentándose sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede dispararse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, de modo que una omisión nunca pase silenciosamente |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |
| `--volumes-only` | Inspecciona los volúmenes montados bajo demanda (agrupados por huella de socket, dispositivo e ID de sistema de archivos, detectando `capacityVaries`) |
| `--compare-volumes <file>` | Compara las observaciones actuales de volúmenes montados contra una instantánea JSON guardada con `--volumes-only` |
| `--storage-job <file>` | Comprueba un JSON `StorageJobPolicy` local (`<= 128 KiB`, propiedad del invocador, sin enlaces ni permisos de escritura para grupo/otros; mutuamente excluyente con `--compare-volumes`) frente a `OmnitronInfra.observeStorage()` sin reservar espacio ni verificar escrituras (`data.jobCoverage`, `writeVerified: false`, hallazgo `infra.storage-job` en caso de cobertura incompleta) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que funciona como puerta de control en CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra consigo cinco comprobaciones y un daemon que no responde arrastra siete. Sin esa sección, una omisión silenciosa y un resultado limpio se imprimen de forma idéntica, y apuntan al operador en direcciones opuestas.

En `--json`, la misma distinción corresponde a dos campos:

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

`ok` significa «no se encontró nada»; `complete` significa «se revisó todo». Una puerta de control que solo lee `ok` no puede distinguir una instalación saludable de una no examinada.

Los hallazgos llevan un `id` estable: `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable`, etc. Una entrada en `skipped` indica el id bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo: el daemon rechaza arrancar con una configuración que no puede cargar, en lugar de arrancar sin aplicaciones, por lo que este hallazgo es lo que un `omnitron up` fallido en el directorio de ese proyecto te habría indicado. La comprobación lee los archivos en lugar de consultar al daemon, porque un daemon que mantiene una configuración cargada hace horas no puede decirte si el archivo ha sido editado desde entonces.

### `omnitron storage roots` {#omnitron-storage-roots}

Previsualiza o guarda identidades de sistemas de archivos locales de la instancia (`device` + `inode`) para reservas opcionales por lotes de almacenamiento del controlador (inicializables mediante `OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` y `OMNITRON_STORAGE_SCRATCH_ROOT`):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Agrega `--native` para apuntar directamente al host local nativo. En un daemon maestro gestionado con raíces virtuales configuradas, estas raíces también activan la [protección de reserva de métricas del controlador](./observability.md#virtual-host-reserve-protection). Consulta [Raíces de almacenamiento y reservas por lotes](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico profundo para una aplicación: servicios expuestos, desglose de memoria, solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderiza el grafo de dependencias de DI en vivo en lugar de la memoria o los servicios |
| `--format <mermaid\|dot\|json>` | Formato del grafo (por defecto `mermaid`) |
| `--focus <token>` | Restringe el grafo a un token y su clausura |
| `--direction <ancestors\|descendants\|both>` | Dirección de la clausura (por defecto `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando parecen JSON; de lo contrario, como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras fusionar las anulaciones de proyecto, stack y por aplicación) con los valores secretos censurados por defecto. Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Muestra los valores secretos en texto claro (solo `admin`; llama a `OmnitronDaemon.revealEnv` y registra una entrada en el registro de auditoría) |

## Daemons remotos {#remote-daemons}

Usa las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Anula el registro |
| `omnitron remote list` | Lista los remotos registrados |
| `omnitron remote status <alias\|uuid> [--health]` | Inspecciona roles en ejecución, observaciones del propietario y procesos de aplicaciones por alias o UUID exacto de nodo registrado (pasa `--health` para incluir el estado de salud actual del daemon/aplicación con códigos de fallo acotados) |

## Operaciones de flota {#fleet-operations}

Agregación entre todos los remotos (y el daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |
| `omnitron fleet list` | Lista los miembros de la flota con frescura del heartbeat y revisiones activas de retención de ubicación |
| `omnitron fleet drain <member-id> [--apply]` | Previsualiza (por defecto) o coloca una retención de ubicación de punto final exacto; los procesos en ejecución permanecen activos |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Previsualiza o limpia una retención de ubicación cuando el miembro tiene un heartbeat reciente (`<= 30s`) y revisión coincidente |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Previsualiza o limpia una retención de ubicación en un miembro fuera de línea y lo marca como fuera de línea (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Verifica un grupo de activos estáticos locales publicado previamente frente a los bytes fijados de solicitud y recibo |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | Observa una transición directa del sistema Linux y una previsualización guardada de arranque de reversión sin detener cargas de trabajo |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Dirige o inspecciona una transición del sistema Linux (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external` requiere `--review <sha256>` del resumen del recibo `runtime update status --journal` aceptado del host para conciliar una instalación directa completada de forma independiente en un plan schema-5 no intentado |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Sella una preparación directa de Linux no confirmada mediante un operador verificado independiente sin iniciar un reemplazo |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Completa o inspecciona una instalación de receptor pasivo sin resolver usando un inspector instalado independiente |
| `omnitron fleet rollout user-enrollment <file>` | Inspecciona en modo de solo lectura un gestor de usuarios de Linux inscrito antes de construir una `userDeploymentPolicy` |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Coloca o inspecciona un archivo de operador de gestor de usuarios de Linux revisado sin activación |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Observa un gestor de usuarios de Linux registrado y devuelve un plan para aprobación por separado |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Entrega un plan de gestor de usuarios revisado a su destinatario registrado sin aplicarlo |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Ejecuta una vez (`execute`) u observa (`observe`) el comando exacto aprobado del gestor de usuarios |

Para un sistema Linux registrado, sigue [entrega y transición](./cluster.md#linux-system-delivery).
Para activos de aplicaciones, consulta [preparación y publicación del gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, frescura del arrendamiento, época y operaciones acotadas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Libera el arrendamiento actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la configuración del daemon.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacena un secreto mediante entrada oculta por terminal o stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Lee un secreto descifrado |
| `omnitron secret list` | Lista todas las claves (con valores ocultos) |
| `omnitron secret delete <key>` | Elimina un secreto |
| `omnitron secret sync-probe-netrc <name> --key <key>` | Materializa o rota de forma atómica `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0600` dentro de `0700`) a partir de un secreto JSON de la bóveda `{ "user", "password" }` para [comprobaciones de estado JSON-RPC acotadas](./infrastructure.md#bounded-jsonrpc-probes) |

`secret sync-probe-netrc` se conecta al controlador local activo seleccionado,
realiza una lectura de la bóveda, valida `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) y
los tokens de credenciales ASCII imprimibles (rechazando `"`, `#`, `\` y `:` en `user`),
serializa los escritores concurrentes mediante un directorio de preparación `.{name}.pending` con permisos `0700`,
ejecuta `fsync` sobre el archivo y el directorio padre, y renombra de forma atómica `health.netrc`
en su ubicación definitiva. Rechaza enlaces simbólicos, enlaces duros, archivos no gestionados, modos/UIDs incorrectos o
un tamaño > 4096 bytes; un escritor interrumpido deja `.{name}.pending` bloqueando nuevas
sincronizaciones hasta que el operador verifique la salida y limpie la preparación. Monte el directorio
padre en modo solo lectura dentro del contenedor en lugar de enlazar el archivo directamente.

El demonio almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un demonio en ejecución es propietario
de las escrituras en la bóveda. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omita el valor para introducirlo sin eco en una terminal, o proporciónelo desde una fuente
segura por stdin. La entrada está limitada a 64 KiB; se elimina un LF o CRLF final.
Se rechazan la entrada vacía y las fuentes posicionales/`--stdin` en conflicto. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los
argumentos del proceso pueden exponerlos. `secret get` imprime el valor deliberadamente; úselo
solo cuando dicha salida sea intencional.

Mantenga las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No coloque credenciales en archivos de código fuente,
paquetes de frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña de la bóveda, las copias de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través del
canal stdin SSH de Xec, en lugar de incrustar credenciales en los argumentos del comando.
La concesión de despliegue existente sigue delimitando esas operaciones. La configuración del nodo
se materializa en archivos privados (0600) para que las aplicaciones puedan reiniciarse independientemente
del controlador; un administrador de ese host puede leerla. La salida de la migración
utiliza el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
los valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspeccione su registro antes de decidir si ejecutarlas de nuevo.

## Despliegue {#deployment}

### Despliegue de proyectos — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ejecuta una canalización de despliegue de un solo paso
registrada (verificada frente a `OMNITRON_DEPLOYMENT_TARGET` — consulte
[Verificar un recibo de despliegue](./releases.md#deployment-target)) o un reemplazo
nativo revisado de versión inmutable:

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

También puede desplegar o revertir una versión compilada directamente mediante
`omnitron stack start <project> <stack> --release <id>`. Volver a una versión
anterior utiliza el mismo flujo de trabajo revisado con el ID anterior. Para una pila local,
consulte [Fijar una pila local](./releases.md#pin-a-local-stack).

`omnitron deploy app` y `omnitron rollback` se mantienen como rechazos: salen con
código distinto de cero sin modificar las aplicaciones porque su antigua ruta por aplicación
no podía instalar una versión solicitada ni restaurar un artefacto anterior. Las
mutaciones RPC correspondientes también se rechazan antes de realizar cambios en la base de datos o en los procesos.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin enviarlo ni iniciarlo. Para compilar una versión
con commits de origen, manifiestos y compuertas de validación, utilice `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de servicios ocultos de Tor para cada contenedor Tor en esta máquina,
o las restringe a un `[project]` y `[stack]` específicos. Admite la opción global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestructura {#infrastructure}

Gestiona contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según el `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona e inicia todos los servicios de infraestructura |
| `omnitron infra down` | Elimina los contenedores propiedad de la configuración independiente actual y conserva sus volúmenes. Se rechaza la opción heredada `--volumes`. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecciona este host, o resuelve una pila registrada y muestra sus contenedores locales o sus observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Muestra los registros de uno o de todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre el shell de PostgreSQL de la pila local o ejecuta SQL una sola vez. El comando devuelve el código de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre el shell de Redis de la pila local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisa (`--dry-run`), ejecuta (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspecciona (`--status`) las migraciones a través del propietario de la pila registrada (`OmnitronProject`); añada `--release <id> --ledger <file>` para migraciones de versiones locales preparadas con registros por programa. Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulte [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Recrea los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran pilas con nombre, utilice el ciclo de vida de proyecto y pila para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión a través del protocolo del ciclo de vida del clúster. Las operaciones directas de contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Canalizaciones (automatización Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida una definición JSON y su grafo de dependencias sin conexión |
| `omnitron pipeline list` | Lista todas las canalizaciones |
| `omnitron pipeline show <id>` | Inspecciona una definición y su revisión actual |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definición JSON o reemplaza su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Persiste una solicitud revisada estable sin ejecutarla |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Reclama e inicia una solicitud preparada una sola vez |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Continúa un punto de control revisado sin volver a ejecutar el trabajo completado |
| `omnitron pipeline reconcile <runId>` | Inspecciona los recibos de lanzamiento remoto sin despachar nuevo trabajo |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Lee la revisión actual y la envía para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Inspecciona pasos, intentos, estado, salida retenida y verificación opcional del recibo de shell |
| `omnitron pipeline cancel <runId>` | Solicita la cancelación y espera la ejecución propia |

Todos los métodos RPC de canalización requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulte [Automatización Xec](./automation.md) para obtener información sobre definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos, o de todas las bases de datos de pila aprovisionadas localmente si no se indica ningún argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido de objetos actual de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de una pila |
| `omnitron backup full` | Recorre las bases de datos de las pilas, los buckets de MinIO declarados, las claves de Tor y el estado del daemon en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, pila, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, `all` (todas las bases de datos) o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configura una
[exclusión programada de base de datos](./configuration.md#scheduled-database-exclusions)
en el daemon propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copias de seguridad manuales. Su salida JSON incluye
`scheduledDatabaseExclusions` cargado y `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Utiliza el proyecto y la pila explícitos para las copias de seguridad de recursos. La infraestructura
conservada mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El daemon verifica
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

La creación y la restauración requieren un administrador. Los clientes de CLI y Console comparten el
contrato de Netron `OmnitronBackups`; `createArtifactBackup` acepta
`{ project, stack, kind: 'storage-objects', bucket }` o
`{ project, stack, kind: 'tor-keys' }`.

Una pasada `full` informa de cada destino de forma independiente, incluidos los inventarios de buckets
no declarados y los fallos. Cubre los recursos aprovisionados en el daemon receptor;
no se comunica automáticamente con daemons remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados en la pila. La captura explícita de artefactos puede indicar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos fluye por el pipeline compartido de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en los
argumentos de los comandos del host. Una instantánea se publica únicamente después de la transferencia y la
validación del archivo. Los cambios en el inventario durante la copia, los nombres de objetos no admitidos y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de los objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Detén los escritores cuando se requiera coherencia de aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilia el destino antes de reanudar los escritores.

Los volcados de bases de datos utilizan un archivo de preparación privado y un único plazo para el proceso local,
la compresión, las escrituras de archivos y la publicación. El presupuesto predeterminado de transferencia de base de datos es de
30 minutos por volcado o restauración. Configúralo en cada daemon, como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
indica el archivo y la incertidumbre. Inspecciona esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan únicamente después de que el índice SQLite confirme de forma duradera
la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o un
fallo al eliminar el archivo conserva el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, las capturas parciales y una pasada de captura vacía devuelven un código de salida
distinto de cero en la CLI. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen entre datos de diagnóstico ausentes y un índice vacío, y siguen
mostrando las pilas sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada
fallida anteriormente permanece como una advertencia en una consulta de estado que por lo demás sea exitosa.

`omnitron backup schedules` informa del presupuesto efectivo de transferencia de base de datos y de
`databaseFreshness` (`source: 'postgres-index'`, que particiona las bases de datos PostgreSQL
locales inventariadas en `withinSchedule`, `overdue`, `missing`, `unscheduled`,
`excluded`, `unconfirmed`, además de `unreachableStacks` e `inventoryIncomplete`,
también incluidos en `omnitron backup list`) junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto agotado es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos de inicio personales de `psql` y se detienen en el primer error
SQL. Ni un error SQL ni un tiempo de espera revertirán las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantén los escritores detenidos e
inspecciona el destino antes de decidir si restaurar de nuevo o recuperar
de otra manera.

Que un cliente Docker local finalice no demuestra que su comando dentro del contenedor se haya
detenido. El pipeline informa de una limpieza sin resolver en lugar de afirmar que ha terminado.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este daemon;
las transferencias S3 y los archivos de Tor tienen límites independientes. Las anulaciones por base de datos y la
terminación verificada de exec dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operación existente de
`OmnitronBackups`. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos independiente en la CLI.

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
Una reconciliación exitosa puede devolver una copia de seguridad con estado **failed**: esto significa que se confirmó
su ejecución detenida, no que se haya creado un archivo. Un resultado sin finalizar o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo
completo en el error JSON. Un intento sin revisar conserva su reclamación del recurso. Ninguno de los dos comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos expirada lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lee su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución finalizó. Un recibo `unknown` significa que el plazo
venció y la ejecución aún necesita reconciliación. El UUID de la operación vincula el
recibo con el diagnóstico del daemon con la fase de transferencia y el recuento de bytes
del archivo. En compilaciones anteriores, consulta la pasada programada coincidente o el error del daemon
cuando un recibo solo informe `BACKUP_FAILED`.

### Revisar una copia de seguridad con estado desconocido {#backup-unknown-review}

**Disponible desde Omnitron 0.4.13.** Cuando la reconciliación del ejecutor no puede determinar el
resultado de una copia de seguridad de base de datos, un administrador puede usar `omnitron backup acknowledge`
para permitir una nueva copia de seguridad sin afirmar que la anterior tuvo éxito, falló o se detuvo:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

El comando registra el actor autenticado, el motivo, la marca de tiempo y la revisión
revisada en el recibo original. Su estado sigue siendo `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación
sin resolver permanecen intactos. El ID de operación anterior no puede ejecutarse de nuevo. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución anterior se ha detenido o está ausente.
El controlador rechaza la revisión mientras siga siendo propietario del intento o esté preparando un
traspaso de entorno de ejecución. `backup operations` sigue mostrando los intentos desconocidos revisados.

Un código de salida cero solo confirma que la revisión se registró de forma definitiva. Tras una respuesta
interrumpida, inspecciona el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la reconciliación conservan sus propias comprobaciones de resultados.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios gestionados estén detenidos mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia de proceso nativo, así como un entorno de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepara
la ventana de mantenimiento y la reversión antes de usar esta vía; el comando en línea normal
no requiere apagado alguno en un controlador compatible.

Una vez registrada una revisión, la selección del entorno de ejecución, el reemplazo del backend y la recuperación
rechazan cualquier controlador que no pueda preservar su historial y su restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del daemon; no se ejecutan mientras el daemon está inactivo.
La captura activa, la restauración y la retención programada bloquean el traspaso del backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a armar las programaciones persistidas.

Omnitron 0.4.9 también aísla las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, de modo que el borrado de archivos grandes no detiene
las llamadas RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes permanecen independientes. Una eliminación se confirma únicamente después de eliminar sus archivos y
su entrada en el índice. En caso de fallo, inspecciona el ID informado antes de reintentar:
es posible que los archivos ya no existan mientras el índice conserva una limpieza sin finalizar.
El listado nunca finaliza esa eliminación de forma implícita.

## Kubernetes {#kubernetes}

| Comando | Efecto |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Lista los pods de Kubernetes |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Escala un despliegue |

## Nodos (máquinas de infraestructura) {#nodes-infrastructure-machines}

Registra máquinas físicas o virtuales para operaciones de flota y
despliegues remotos. A diferencia de los `remote daemons`, los nodos son objetivos SSH
que pueden o no ejecutar un daemon.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta los flags a continuación) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo administrador |
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker inscrito. Requiere un administrador. |

Usa `omnitron --json node list` para la automatización de flotas. Cada nodo incluye su ID completo, endpoints, runtime, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene observaciones. El mismo comando funciona con controladores anteriores.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de node-check pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Clasifican
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
para que los tiempos de espera agotados de SSH o las salidas mal formadas nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación mediante clave SSH, el registro de nodos guarda una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una elección explícita de credenciales. Las claves en línea existentes se mueven al almacén (vault) durante el inicio. Si el almacén no está disponible, se conserva la credencial original para la recuperación y el controlador informa de la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras
de origen retenidas con PostgreSQL usando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la transacción
de almacenamiento durable de Titan. El origen acepta la prueba solo después de ese commit.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tiene el valor predeterminado `1` y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye conteos, filas de origen sin resolver y un objeto `continuation`.
Reanuda su `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Tras un acuse de recibo fallido, reintenta el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo anterior sin
entradas no verificadas responde como una operación nula (no-op). Para un nodo anterior con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta silenciosamente
código SSH. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Flags de `omnitron node add` {#omnitron-node-add-flags}

| Flag | Obligatorio | Valor predeterminado |
| ---- | ----------- | -------------------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Prompt oculto en terminal o lectura desde una tubería |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, una terminal interactiva muestra un prompt enmascarado: **Enter**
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

## Webapp (interfaz de consola) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para CLI y daemon. Start usa
el socket local de administrador del daemon en servicio y sus puertos configurados y
política de publicación. Status y stop inspeccionan Docker de forma independiente, por lo que un
backend con fallos no impide detener su Console. Una actualización de runtime revisada activa
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales de ciclo de vida utilizan bloqueo nativo de macOS/Linux.

Los cinco comandos admiten el flag global `--json`. La salida de compilación incluye `distPath` y
`durationMs`; se captura la salida del subproceso del compilador. Start informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; stop informa `stopped` y
`autoStart`. Un valor nulo de `autoStart` significa que no existía ninguna configuración guardada del daemon para
actualizar. Open espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició Console primero.

Los errores de ciclo de vida distinguen `outcome: "not-started"` (por ejemplo, el daemon
está ausente), `"unknown"` (la operación del contenedor falló y pudo haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero un paso posterior,
como abrir el navegador del sistema, falló). Un resultado aplicado
no es una reversión (rollback). Inspecciona `omnitron --json webapp status` antes de reintentar.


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
| `1`  | Fallo general (daemon inalcanzable, error de autorización/RPC, error de configuración, puerta fallida o bloqueador) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, discrepancia de suma de comprobación en `migrate verify`, `OmnitronCluster` no disponible en `cluster status`, o evidencia incompleta de `stack diagnose` / `release status` |
| `130` | Interrumpido por `Ctrl+C` (`SIGINT`) |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agente.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige a jq para cualquier
  comprobación programable mediante scripts.
- **`omnitron logs my-app -f --grep error`** — seguimiento acotado sobre un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — ten en cuenta la
  cadena JSON entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar lo que ya está
  en ejecución evita arranques dobles accidentales.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con estilos; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del runtime.
Consulta [Lanzamientos y verificación](./releases.md) para obtener los comandos de compilación, atestación,
transferencia al almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales de los stacks, la accesibilidad
de los nodos y los conteos de aplicaciones junto a sus últimos despliegues registrados.
`--json` transporta la misma evidencia. El código de salida `2` señala una respuesta incompleta,
incluida una identidad de lanzamiento actual no reportada; no debe tratarse como
«nada desplegado». `release list` y `show` describen artefactos del controlador
e historial de auditoría, no una afirmación de que esos artefactos estén actualmente en ejecución.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo lectura
de los archivos retenidos de cada stack, el bootstrap y la compilación del framework
reportada. No reinicia aplicaciones ni cambia su evidencia de lanzamiento. El SHA-256 del archivo
y el conteo de bytes identifican cada lanzamiento coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodos no disponibles permanecen visibles. JSON mantiene estos
resultados en `installed`, separados de los recibos de lanzamiento verificados y del historial de auditoría.
Un bootstrap coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para lectores (viewers) y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en una pila remota. `--username` crea una cuenta y almacena su contraseña generada en la bóveda; `--show` y `--census` la inspeccionan. `--remove` requiere el id de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Consulta directamente el bloqueo de mantenimiento de la pasarela de forma predeterminada (distinguiendo errores de transporte, canal de datos, comando y JSON sin leer el entorno del contenedor). `on --minutes 15` establece un bloqueo acotado y `off` lo libera (separando las pasarelas detenidas de las inspecciones de contenedor fallidas). Pasa `--user-hold <hex>` con `--json` (prohibiendo `--minutes`, fijado estrictamente al lanzamiento remoto seleccionado de la pila y al destinatario inscrito) para las acciones de mantenimiento de par de usuarios revisadas `review`, `hold`, `verify` y `release`. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un demonio remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones selladas de Linux bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y resúmenes (`digests`). Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la calificación. `--stage` distribuye las compilaciones del catálogo coincidentes. `--apply` envía el plan después de que cada nodo califique. `--wait` sigue la calificación o activación. Usa `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización revisada del backend gestionado en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado (incluyendo `Selection revision at preflight <N>` / `preflightSelectionRevision`) y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Comprueba un resultado incierto frente a la evidencia actual del nodo (usa `--superseded-by` al conciliar frente a un commit sellado más reciente). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Comandos de entrega del sistema Linux inscrito, admisión/finalización del receptor, sellado de preparación y recuperación pasiva de cercas de etapa (`stage-fence`). Consulta [Entrega del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Comandos del gestor de usuarios de Linux para inscripción de solo lectura, entrega de pares, vinculación de planes y traspaso residente de un solo uso. Consulta [Entrega del sistema Linux](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Conserva grupos de recursos estáticos inmutables entre lanzamientos en un nodo remoto o de forma local (`--local`). Consulta [Grupos de recursos estáticos inmutables](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Flujo de trabajo de custodio por socket Unix local para la aprobación bilateral Ed25519 + X25519 de enlaces de infraestructura heredados. Consulta [Enlaces de infraestructura retenidos](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Inspecciona las CLI de proveedores de Agent Studio instaladas localmente y la disponibilidad de los adaptadores. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Conecta un adaptador de suscripción local a un espacio de trabajo de proyecto o sala de planificación. Consulta [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto de la bóveda sin imprimir su valor. `--bytes` acepta 16–1024, 32 de forma predeterminada; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves de la bóveda sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC emparejada y un valor de autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona servicios del host remoto sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Las claves de configuración de credenciales son rechazadas. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines las dos opciones de cursor. `--limit` acepta 1–500, 50 de forma predeterminada. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un
censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas,
y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la
política del proyecto antes de aplicar la limpieza.

Los recibos de planes de flota exponen las `backupOperations` de cada objetivo. La CLI y Console
muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados
siguen estando disponibles. Un intento finalizado no necesita cancelación; los intentos activos
modificados o nuevos requieren una nueva revisión. La reversión automática no tiene permiso
para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere una
activación de paquete a partir de su recibo. Usa el recibo generado por la operación
correspondiente; la recuperación no es un lanzamiento nuevo ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a las pilas
de aplicaciones. Las operaciones basadas en manifiestos usan `expectedGeneration` para comprobaciones
de comparación e intercambio (`compare-and-swap`), de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente:

- `omnitron --json infra ingress configure <host.json>` — configuración inmutable única del proxy del host
- `omnitron --json infra ingress status` — lee las generaciones configuradas y observadas, `ownerRevisions` y `recoveryPending`
- `omnitron --json infra ingress check <manifest.json>` — comprobación de admisión de solo lectura (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — preparación inmutable + `nginx -t` real (`nativeConfigValidated: true`, devuelve `ownerRevision`)
- `omnitron --json infra ingress apply <manifest.json>` — publicación atómica de enlace simbólico + confirmación por loopback (admite `preparedOwnerRevision` y `takeover` heredado inicial)
- `omnitron --json infra ingress remove <manifest.json>` — elimina un propietario `(project, stack, app)`
- `omnitron --json infra ingress restore <manifest.json>` — revierte un propietario usando `fromGeneration`, `expectedGeneration` y `expectedOwnerRevision`
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — revierte un traspaso inicial de origen heredado de secuencia 1 antes de que se una otro inquilino
- `omnitron --json infra ingress recover` — concilia una publicación o diario de traspaso interrumpido

Consulta [Ingress público propiedad del host](./infrastructure.md#host-owned-public-ingress) para ver los esquemas de manifiestos y los requisitos previos de traspaso.

Para una ventana de mantenimiento controlada, conserva los dominios, TLS y
puertos reservados del propietario y usa `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta.
Valida y aplica antes de cambiar sus servicios o montajes estáticos. HTTPS devuelve
`503`, `Retry-After: 60` y `Cache-Control: no-store`; otros propietarios conservan sus
rutas. Conserva la generación anterior y la revisión de propietario de mantenimiento para
`infra ingress restore`. Abre el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad.
Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento
persiste entre reinicios del demonio hasta una publicación o restauración explícita.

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

Consulta [Acceso a Console](./access.md) para la entrada de contraseñas, paginación de cuentas y cambios de rol atómicos. Consulta [Espacio de trabajo SSH](./terminal.md) para pines de host verificados de forma independiente, propiedad de sesiones y desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporciona `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos desde el demonio en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un indicador oculto o stdin |
| `omnitron access role` | Cambio de rol por comparación e intercambio y revocación de sesiones |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en la huella digital de un host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este invocador |
| `omnitron terminal close` | Cierra un terminal propio |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones verificadas usan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulta [Espacio de trabajo de archivos](./files.md) para ver indicadores, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado de la pila incluye un `stopOperation` duradero con confirmación por nodo.
Una respuesta perdida queda sin confirmar y la CLI finaliza con error hasta que cada nodo requerido
confirma la detención. Consulta [detenciones de pila confirmadas](./projects.md#confirmed-stack-stops)
para reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Demonio](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada
  comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica (GUI)
