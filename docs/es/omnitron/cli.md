---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Busca comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión utilizan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración y migración
se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden ejecutarse sin un
demonio en ejecución.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión de código fuente en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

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
| ¿Se actualizó todo el nodo? | Compara el paquete y el commit de Git en cada fila de backend, propietario y guardián. Un traspaso de backend puede dejar los demás roles en una compilación anterior. |
| ¿La observación es reciente? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Expande tu terminal y lee las filas de procesos con sangría para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está lista la aplicación para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y la versión. Un proceso en línea puede seguir esperando una dependencia. |

Los nodos más antiguos pueden omitir una versión o procesos secundarios. Trata `not reported` como evidencia faltante. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y las generaciones de aplicaciones devueltos.

## Inspeccionar una pila {#inspect-one-stack}

Elige una pregunta e introduce los nombres obtenidos de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador.
Ejecuta tú mismo el comando resultante contra el controlador correspondiente.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comienza con una instantánea y luego espera dos observaciones saludables
de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y pila.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de la versión, el lanzamiento y la infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja la pila intacta.

Si falta un requisito previo, [inspecciona los cambios planificados](#stack-management)
antes de decidir un inicio. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                 |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime indicadores de carga y estilos |
| `--version`                               | Imprime la versión de la CLI                           |
| `--help`                                  | Ayuda por comando                                      |

Los comandos que admiten `--json` devuelven un único resultado `{ "ok": true, "data": ... }`
en stdout; los errores utilizan `{ "ok": false, "error": ... }` en stderr. La salida legible por máquina
es un contrato de acción explícito. Los comandos no compatibles rechazan la marca **antes de
cargar o ejecutar su acción**, con código de salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también se aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que finaliza sin devolver un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Es posible que su operación se haya
completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones grandes de registros permanecen completas
cuando se canalizan hacia otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

## Índice de comandos {#command-index}

| Grupo | Comandos |
| ----- | -------- |
| **Ciclo de vida del demonio** | `up`, `down`, `ping`, `kill` |
| **Instalación y reemplazo del backend** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Compilaciones del controlador** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Admisión de versiones** | `stack check-release <project> <stack> <id>` |
| **SDK de desarrollo** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proyecto** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topología** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Pila** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo de vida de la aplicación** | `start`, `stop`, `restart`, `reload` |
| **Información** | `list` (alias `ls`), `status`, `config`, `init` |
| **Monitorización** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalado** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [Entrega en sistemas Linux](./cluster.md#linux-system-delivery), [preparación de gateway](./releases.md#prepare-gateway) |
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
de arranque en SQLite privado sin iniciar las aplicaciones. Requiere permisos de administrador,
utiliza procesos lectores separados y acotados, y devuelve los fallos por aplicación mientras
conserva los últimos metadatos correctos. Las lecturas del grafo siguen estando disponibles para los lectores.
Actualiza después de recompilar aplicaciones o dependencias; inspecciona las marcas de tiempo de origen/captura y
las advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para una pila local de propiedad independiente.
El administrador puede capturarlas mientras la versión anterior sigue en ejecución. Consulta
[preparación de versiones locales](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada.
`export` escribe JSON portátil; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese objetivo. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` de forma
predeterminada. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del demonio. `up --dry-run` muestra una vista previa, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` sale con código 2 cuando la integridad es
desconocida o no coincide. Los comandos directos `up` y `down` requieren una instalación independiente. Para un cambio de esquema en un controlador en clúster, usa el flujo de trabajo de esquema de backend revisado. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo del backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> --check` valida un artefacto candidato y uno de reversión. Sin `--check`, reemplaza únicamente un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza reemplazar preventivamente un backend activo no relacionado; puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio. Pase `--check` (`omnitron --json backend recover <checkpoint> --check`) para realizar una inspección de solo lectura de una activación interrumpida mientras la API pública del backend no esté disponible; `--check` nunca otorga control, escribe recibos ni inicia un backend. En una instalación de usuario administrada en macOS cuya fuente preparada restaurada publicó un certificado de disponibilidad y luego finalizó bajo una retención `unconfirmed`, ejecute `omnitron --json backend recover --certified-source --check` para inspeccionar el registro certificado y `omnitron --json backend recover --certified-source --review <sha256>` para autorizar la continuación de la misma versión sin combinarlo con un argumento de punto de control ni con otras marcas de recuperación. Pasar `--review` junto con un punto de control posicional se rechaza para que una inspección no pueda ejecutar la recuperación accidentalmente.

`omnitron backend install <sealed-runtime>` copia una versión verificada en almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y cualquier activación sin finalizar. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; confirma la selección después de alcanzar el estado de disponibilidad y conserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el bootstrap de administración independiente para la recuperación. Si una actualización anterior dejó el lanzador en una versión más antigua, ejecute `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza el lanzador de forma atómica bajo el bloqueo de instalación. No selecciona un backend diferente ni reinicia servicios o aplicaciones, y rechaza una activación sin finalizar. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los inicios y transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instale el candidato y luego ejecute su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta, así como el alcance de la migración. Puede ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un worker supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los workers inscritos y las instalaciones sin un rol administrado demostrado comparan ambos registros. Los cambios en las migraciones de worker requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece compatibilidad con el propietario en vivo. Use `backend upgrade --check` para esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen de configuración y los intentos exactos de respaldo. La aplicación solo puede cancelar esos intentos propios mediante sus revisiones del diario. El candidato aún valida el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` por separado es una inspección, no una aprobación persistente. Los planes de flota y de local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes admitidos, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o reanuda mientras conserva el propietario de ejecución y los procesos de aplicación. La versión existente del backend se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo de migración compartido. Después de una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, comprobando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan aplicado exacto para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos externas y las transiciones de esquema de nodos locales.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Comprueba el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; no aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión ordinaria de infraestructura y puede rechazarse mientras otra operación permanezca sin resolver.

Use la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados por el propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend los informa.

### Recuperación tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar vivos los procesos de aplicación. Un nuevo propietario no puede adoptar sus identificadores nativos de proceso, y el inicio normal rechaza un recibo anómalo del mismo arranque. Conserve la evidencia del fallo y prepare un drenado y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios del sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan privado de recuperación. Proporcione cada PID registrado previo al fallo de aplicación, worker y descendiente como una lista separada por comas, incluidos los procesos que no sean de Node. El plan vincula los tiempos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo anómalo del propietario. Linux también registra los cgroups configurados; macOS registra el dominio de launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando solo escribe registros privados de plan/sello; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o los planes heredados sin sellar requieren una nueva preparación.

Después del drenado aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del propietario anterior hayan terminado, que ambos servicios configurados estén detenidos, que los grupos de propiedad observados estén vacíos, que cada tiempo de vida registrado haya desaparecido y que los sockets de ejecución estén ausentes del kernel. Las observaciones desconocidas o incompletas, o los cambios en la configuración, el diario, la sesión de arranque o el plan rechazan la recuperación. Solo se puede eliminar un socket de propietario que se haya demostrado obsoleto. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba abarca las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios normales de launchd no tienen un aislamiento equivalente a cgroup: un proceso ya desvinculado y reasignado a otro padre que nunca se registró en ese grupo no puede descubrirse de forma fiable. Incluya los descendientes registrados de forma independiente y audite el drenado; no trate una búsqueda vacía por nombre de proceso como evidencia. Las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben tener éxito en su totalidad.

La barrera de arranque de macOS usa `kern.bootsessionuuid`, compartida con la inspección del tiempo de vida de los procesos. El texto histórico de `kern.boottime` puede desviarse mientras el mismo kernel sigue ejecutándose; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita conciliación explícita incluso cuando su texto difiera. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para el inicio normal. Las identidades de escritor de registros heredadas o mal formadas permanecen sin confirmar mientras su PID esté vivo; los diagnósticos explican la incertidumbre y la recuperación solo continúa después de establecer la terminación nativa.

Un propietario de reemplazo compatible consume el reconocimiento una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node retiene el descriptor de archivo bloqueado después de que el auxiliar finaliza; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro duradero de consumo también evita la repetición cuando falla la publicación final del reconocimiento. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones frente a otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y evidencia nativa nueva. Un entorno de ejecución anterior sin este contrato de recuperación solo puede restaurarse después de que un reemplazo haya completado un apagado genuinamente limpio. No prometa una reversión incondicional a un binario antiguo tras otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulte [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del runtime local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación nativa de artefactos. `omnitron runtime update`
se encarga de una transición revisada de la supervisión local, Console y las pilas registradas.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits ejecutables y compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de pilas, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una sola vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el recibo duradero sin conexión. Proporcionar un digest también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni reproducir una operación |
| `omnitron runtime update recover <digest>` | Libera la admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior después de una transición de proceso |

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

Revisa el alcance devuelto, las condiciones de preparación y las limitaciones de recuperación antes
de aplicarla. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones listadas. Inspecciona
`pnpm exec xec update local-sync --status` después de una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya sirve el estado
revisado, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración usa `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un runtime
verificado para el mismo commit y productor nativo de Node; un checkout modificado requiere
una nueva preparación. En el checkout de desarrollo, también descubre la compilación
de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de su uso, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el runtime.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba del sistema de archivos
local al proceso de su objetivo verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la hora de cambio de cada entrada sin volver a leer el mismo contenido. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un proceso nuevo o una copia distinta verifica de forma independiente. Una ruta serializada y
un SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes juntos. La instalación vacía en disco
hasta 16 archivos regulares juntos, y luego los directorios después de sus descendientes. Cada
fase espera por su E/S admitida antes de devolver un fallo, y la instalación
se publica solo después de que la verificación y la durabilidad tengan éxito. Estos límites reducen
el trabajo en serie sin cambiar la admisión de copias de seguridad, estado en vivo o reversión.

En compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
recibo de instalación tan pronto como se instala el runtime sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso separado reclama el directorio
de compilación temporal. Mantén el mismo `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación y cualquier error. Después de una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. El trabajador comprueba la identidad del directorio
y el bloqueo de compilación antes de la eliminación. El runtime instalado y el recibo de
actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura con respecto al trabajo en ejecución. Su plan nombra los intentos
exactos de copia de seguridad de propiedad local que la aplicación de la actualización puede cancelar. Las restauraciones,
los resultados desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando
la admisión; nunca se tratan como una cancelación exitosa.

La salud de la aplicación preparada sigue siendo el mínimo de aceptación durante la verificación
final. En `apply`, una salud peor se rechaza antes de la admisión o de cambios de proceso;
el plan revisado no se reemplaza con una línea base más débil. La mejora
por sí sola preserva el digest. Otros cambios, incluidos la generación de la aplicación,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Esto no hace que una rotación de trabajadores sea compatible con un plan anterior. Consulta
[límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. Comparar su
intención de reinicio excluye solo las marcas de tiempo `loadedAt` del proyecto, por lo que recargar definiciones
idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de lanzamiento y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa roles, aplicaciones, salud, observadores de fuentes, definiciones
de lanzamiento retenidas, Console y contenedores nativos bajo un único plazo límite de 15 minutos.
Una observación de inicio o disponibilidad explícitamente pendiente puede estabilizarse dentro de ese
presupuesto. Una intención cambiada o una propiedad ajena se rechaza de inmediato. Una lectura perdida o
una observación expirada registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspecciona el recibo y reconcilia el estado completo
de servicio, o solicita la recuperación; ninguna de las operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el presupuesto expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID reportado. El mismo motivo aparece en
`receipt.error` cuando inspeccionas la actualización sin conexión. Una observación de `console`
puede identificar una publicación pendiente de Console. Una observación de `applications` puede
nombrar la aplicación que espera una nueva generación de proceso.

Al aplicar el digest revisado se registra primero `draining`. En compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras Console y las aplicaciones actuales siguen sirviendo. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El recibo registra cuándo
comenzó y finalizó la asignación en `consoleAllocation.target`. Una vez que el antiguo
Console libera su dirección, el controlador inicia ese mismo contenedor y lee
su sello de compilación por HTTP. Una respuesta de Docker perdida se reconcilia contra el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original todavía posee el nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y retiene el inicio de las aplicaciones. El mismo error puede bloquear la recuperación
en esta compilación. Inspecciona el ID original en `plan.consolePublication.containerId`,
el recibo de asignación y la compilación servida por HTTP antes de programar la
recuperación asistida por el operador. Preserva el contenedor existente y su configuración
hasta que se haya establecido la identidad de servicio.

El coordinador compilado con `d1068168` verifica qué contenedor mantiene el
nombre público después del apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo recibo de retiro. Un
contenedor diferente en el nombre público bloquea la operación. Volver a comprobar una asignación
lista preserva el momento en que estuvo lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos
inacabados listados en el plan. Un intento que ya finalizó se observa sin
volver a reproducirlo. El controlador
requiere entonces un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo recibo
nativo de actualización antes de restaurar las programaciones y admitir efectos de copia de seguridad. Las
programaciones guardadas se reanudan después de que se persista `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras está retenida, un único observador con ámbito limitado vuelve a comprobar el
recibo después de un segundo. Nunca borra reclamos de copias de seguridad desconocidos ni reescribe las
programaciones del operador. `omnitron backup schedules` informa la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación
perdida deja `draining` en el recibo. Recuperar esa fase solo
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque de pilas revisado, a menos que cada pila
ya tenga la misma revisión exacta de preservación de infraestructura guardada. Instalar un nuevo
candidato no añade esta capacidad al runtime anterior. Para una instalación
más antigua, comprueba primero una transición solo de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Después de revisar y activar esa transición, vuelve a preparar `local-sync`.
El paso solo de backend preserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión del propietario.
Consulta [traspaso de backend](./backend-handoff.md) para conocer su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact`, `inspectRuntimeArtifact`,
`sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` o
`runtimeDigestRecord` desde `@omnitron-dev/omnitron/runtime-artifact`.
`inspectRuntimeArtifact` devuelve una comprobación `assertUnchanged()` para una instantánea
verificada del sistema de archivos (`RuntimeArtifact`). Una instantánea modificada invalida la
prueba; no es una autorización duradera para ejecutar o activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona el stack de destino. Haz coincidir el ID del release y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Verifica el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida en privado. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` utiliza la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado sobre esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` produce una definición vinculada al release de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar la admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este release. Revisa sus bloqueos antes de detener cualquier componente. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La reconciliación lee los recibos. La ausencia de respuesta por sí sola no puede indicarte si el destinatario ya actuó.

- Para un release seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona los valores originales de `--release`, el digest de `--manifest` y `--node-id`. Esto comprueba las aplicaciones en ejecución sin lanzar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas después de que fallara un prerrequisito. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando correspondiente para administradores de Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica la evidencia del host y del reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su equivalente local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador caído y su lease. Retira únicamente el lease revisado en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente `omnitron.config.ts` en el directorio de trabajo actual o en cualquier directorio ancestro.

| Opción | Efecto |
| --- | --- |
| `-c, --config <path>` | Ruta explícita a `omnitron.config.ts` |
| `-p, --project <name>` | Nombre inicial del proyecto (predeterminado: detección automática desde CWD) |
| `-f, --foreground` | Ejecuta el daemon adjunto a la terminal o al supervisor |
| `--no-infra` | Omite el aprovisionamiento de infraestructura Docker |
| `--no-watch` | Desactiva la vigilancia de archivos en todo el daemon |
| `--master` | Primera ejecución: configura como maestro en un clúster |
| `--slave [host:port]` | Primera ejecución: configura como esclavo; dirección del maestro opcional |
| `--webapp` / `--no-webapp` | Alterna el inicio automático de la interfaz de consola |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su cierre. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y retorna sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon: detiene de forma ordenada cada proyecto, stack y contenedor de infraestructura gestionado que pertenezca a esta instalación independiente. Admite `--json` global y sale con un código distinto de cero si el cierre falla o no se puede alcanzar el daemon.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas de compilación, la capacidad configurada del compilador, los trabajos activos y en cola, y la compatibilidad con la publicación en almacén compartido. Admite `--json` para puertas de CI o de pipeline.

### `omnitron release builds [project]` {#omnitron-release-builds}

Lista los trabajos de compilación del controlador, restringidos opcionalmente a un `[project]` registrado. Admite `--json` para clientes de agentes o de CI.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Lee un único trabajo de compilación por ID, incluidas sus puertas, su progreso y el último error. Pasa `--follow` para observar las transiciones de fase hasta que el trabajo se estabilice; admite `--json`.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Cancela un trabajo de compilación en cola o en ejecución por ID sin perturbar las ranuras ocupadas por otros proyectos. Admite `--json`.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Lee la decisión de admisión de despliegue para un stack local o remoto usando el mismo método de solo lectura que el diálogo de despliegue de Console. Admite `--json` y sale con un código distinto de cero en caso de rechazo.

| Opción | Efecto |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: revisa un reinicio de aplicación sobre el mismo propietario y los contenedores conservados |
| `--prepared <digest>` | Vuelve a comprobar una fuente de reemplazo preparada exacta |
| `--recovery-release <id>` | Revisa un release de retorno cualificado para escrituras sobre el esquema migrado |
| `--recovery-run <uuid>` | ID de ejecución de cualificación nativa para el release de recuperación |
| `--recovery-probe <commit>` | Commit completo de Git de la sonda de recuperación de aplicación cualificada |
| `--first-write` | Inspecciona las aplicaciones supervisadas y la admisión de primera escritura para una migración aditiva |
| `--verify-run <uuid>` | Vuelve a leer una copia física cerrada nativa durante la inspección de primera escritura |

### `omnitron ping` {#omnitron-ping}

Comprueba si el daemon responde en su socket. El código de salida `0` significa alcanzable; un código distinto de cero significa que el daemon está detenido o inalcanzable. Admite `--json`.

### `omnitron kill` {#omnitron-kill}

Termina a la fuerza el proceso del daemon local cuando `omnitron down` no responde. No realiza un drenado ordenado de las aplicaciones; inspecciona después los procesos en ejecución y los recibos del propietario.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente, el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa el backend. En modo acoplado, el daemon también es propietario de los procesos de aplicación, por lo que su fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de aplicaciones tienen responsabilidades separadas.

| Comando | Efecto |
| --- | --- |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes para propietario/backend sin detener los procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par dedicado de systemd. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué informa |

La preparación asigna por defecto ambos roles al entorno de ejecución sellado seleccionado. `--owner-runtime` selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala con el mismo hash de propietario, hash de backend seleccionado y ámbito de servicio después del cierre revisado. Repite `service install --prepare` mientras esté detenido para revisar distintos roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de ejecución, ámbito y servicios nativos; su entorno privado validado se conserva exactamente, incluidos los secretos ausentes del shell actual. Los registros guardados no válidos rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de operación del entorno de ejecución y requiere procesos detenidos y servicios nativos inactivos; la ausencia de un PID por sí sola es insuficiente. No detiene servicios, no elige una alternativa de respaldo ni actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend utilizan `backend upgrade` y conservan el propietario actual.

| Plataforma | Qué se escribe |
| --- | --- |
| macOS | LaunchAgent en `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidad de usuario de systemd en `~/.config/systemd/user/omnitron-daemon.service` |

**Los reinicios solo ocurren ante fallos**, por lo que `up` y `down` conservan el significado que tenían. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un fallo inesperado o un `SIGKILL` termina de forma anómala y se vuelve a iniciar (`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure` en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que bifurca `omnitron up` —una única ruta de código del daemon con dos lanzadores—, y ese punto de entrada mantiene una guarda de PID de instancia única, de modo que nunca pueden enlazar ambos a la vez.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación de origen actualiza
sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquete reparada se
vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y el RPC
reportan éxito únicamente para aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o
en curso antes de volver a intentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm del espacio de trabajo consumidor y el archivo de bloqueo de distribución |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de aplicaciones locales observadas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido sobre la infraestructura revisada y continúa observando. Agrega `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>]` | Verifica las importaciones y muestra el origen activo. Para un stack, compara sus salidas de SDK y las generaciones actuales del propietario con los recibos de actualización registrados. Admite `--json` global. |
| `omnitron sdk prepare [checkout] --check` | Averigua si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omite `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento de SDK registrado frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y conserva el intento incierto anterior en el historial. |
| `omnitron sdk registry` | Restaura la instalación congelada del registro |
| `omnitron sdk vendored` | Restaura los archivos empaquetados del SDK y verifica la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes retenidos del SDK y las vinculaciones de dependencias sin recompilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición retenida con propiedad de archivos verificada y aplicaciones
de origen detenidas. Con `--stack`, también comprueba el stack local nombrado. Se
niega a sobrescribir ediciones no relacionadas o salidas cuya propiedad no se registró
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y vinculaciones; no
reinicia aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status`
y el estado revisado del stack antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de compilación
de Turbo, el productor nativo de Node y los resúmenes de salida. Reporta una compilación vigente solo
cuando coinciden con el punto de control de compilación guardado. Fuentes o dependencias modificadas, una
compilación incompleta o un punto de control anterior requieren `sdk dev` para recompilar; la inspección
nunca instala, compila ni reinicia aplicaciones.

La observación del SDK utiliza Xec Loader para la observación del sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no admitidas o sin límites producen un error explícito. Se detectan los guardados atómicos, se fusionan los cambios y las ediciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no activan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa se estabilice.
Consulta [desarrollo local de SDK y despliegues de registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con muchos stacks con nombre. Registra el repositorio
una sola vez; las configuraciones de subdirectorios aportan stacks a ese propietario. Consulta
[proyectos y stacks](./projects.md) para ver la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una sola vez |
| `omnitron project configuration list <project>` | Lista las fuentes de configuración propias |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origen; `--registration` opcional conserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura una fuente importada como un registro independiente sin reiniciar aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite `--json` global |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Anula el registro (no elimina archivos) |
| `omnitron project scan` | Escanea los arranques de aplicaciones y reporta sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores
típicos: `dev`, `staging`, `prod`). Los stacks delimitan los despliegues y
la infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtrar con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuevo stack (`-t, --type local\|remote\|cluster`, por defecto `local`; `-a, --apps` nombres separados por comas o `all`, por defecto `all`) |
| `omnitron stack delete <project> <stack>` | Elimina un stack |
| `omnitron stack status <project> <stack>` | Estado por aplicación dentro del stack |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluido su ID de operación y cualquier ID de release |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Vista previa o confirmación de administrador de las [observaciones de contenedores preservados](#revalidate-local). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Vista previa o confirmación de administrador de una [recarga local de Lua del gateway](#reload-local-gateway) en un stack local del árbol de trabajo en ejecución con contenedores preservados. |
| `omnitron stack prepare-release <project> <stack> <release>` | Obtiene una release faltante del almacén configurado, comprueba la admisión del destino y prepara los archivos en un stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia el stack. Una release explícita se convierte en la selección local duradera. Los inicios posteriores la reutilizan. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia un stack local detenido desde su código fuente registrado y borra su selección de release. Los stacks de solo release rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanuda la release retenida en los nodos de una detención de clúster confirmada. Los resultados parciales y sin confirmar terminan con código distinto de cero. Inspeccione cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecciona cada destino con `--dry-run`. El comportamiento predeterminado detiene las aplicaciones y los contenedores, conservando los volúmenes. Agregue `--keep-infrastructure` para detener las aplicaciones mientras se preservan los contenedores y la propiedad. Use el mismo modo y digest para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Muestra los detalles de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo para aplicaciones también deshabilita la reanudación automática de aplicaciones
y preserva la release seleccionada. Un reinicio del backend o del propietario no la vuelve a iniciar;
use un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no puede
confirmar la retención bloquea la preparación en lugar de recibir una alternativa destructiva.
Consulte [detenciones de stack confirmadas](./projects.md#confirmed-stack-stops).

### Después de un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que posea su infraestructura, una
asignación retenida y una aprobación previa de inicio con preservación.

```bash
omnitron --json stack revalidate sample dev
```

Compare el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspeccione `data.launch` antes de decidir si confirmar.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación usando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La monitorización recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónelo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pase el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto inspecciona los
contenedores nuevamente. Un contenedor reemplazado o un cambio de propietario, configuración
o enlace de ingreso bloquea la confirmación. Ninguno de los pasos inicia aplicaciones,
aprovisiona contenedores, selecciona una release ni ejecuta migraciones.

### Recargar un módulo Lua local del gateway {#reload-local-gateway}

En un stack local del árbol de trabajo en ejecución, con propiedad independiente y un contenedor
de gateway preservado, un administrador puede revisar y recargar un único archivo
`lua/*.lua` existente (modo `0644`) que haya cambiado entre dos commits de Git distintos
de 40 caracteres, sin detener las aplicaciones ni reemplazar el contenedor.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

La vista previa lee ambos commits desde los objetos locales de Git, verifica que HEAD, el índice
de Git y los archivos montados en vivo coincidan con `--to`, valida los cuatro montajes de solo lectura
del gateway (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`),
y devuelve `operation: "reload"` (o `"adopt"` cuando una recarga confirmada
previamente solo espera la reconciliación del monitor) junto con un `digest` SHA-256
de 64 caracteres. Confirme con `--review <digest>`:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

La recarga prueba la configuración de OpenResty, registra un recibo de intención privado en
`~/.omnitron/gateway-reloads/<container-id>/checkout.json`, envía una señal `HUP`,
espera a los workers de reemplazo bajo el mismo proceso maestro y renueva la aprobación
de inicio guardada solo cuando `launch` es `renew`. Si se pierde el acuse de recibo RPC
durante la confirmación, la CLI finaliza con un código distinto de cero con `outcome: "unknown"` y no
reintenta automáticamente; inspeccione el stack y vuelva a obtener una vista previa antes de realizar otra
acción.

### Reiniciar con infraestructura preservada {#restart-with-preserved-infrastructure}

Para una release retenida, inspeccione el inicio con preservación antes de ejecutar:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la detención revisada, use el digest devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión de la release y la evidencia de infraestructura nativa.
Omite el aprovisionamiento, la configuración inicial, las migraciones, las cargas estáticas y el aprovisionamiento
del entorno; una discrepancia rechaza el inicio. Un cambio en el entorno de ejecución o en la ruta de instalación
puede invalidar el digest anterior, lo que requiere una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación. Un inicio
normal o un inicio automático no pueden reemplazarla silenciosamente por una reconciliación. `--infrastructure reconcile`
explícito es una operación de aprovisionamiento, configuración y migración revisada por separado. Consulte [propiedad de la infraestructura](./infrastructure.md#infrastructure-ownership)
para conocer el límite de responsabilidad.

Antes de un primer inicio o después de cambiar un entorno:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

El mismo informe aparece en **Stacks → Diagnose** en Console. JSON incluye
`checkedAt`, `durationMs`, `status`, `checks` estructurados y cobertura `deferred`
explícita. El código de salida `0` significa que las comprobaciones de requisitos previos pasaron, posiblemente con
creaciones o descargas planificadas; `1` significa que se encontraron bloqueos; `2` significa que la evidencia está incompleta
o la solicitud falló. Una comprobación de requisitos previos exitosa no certifica las migraciones de base de datos
ni el inicio de las aplicaciones. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de contenedores, cambios de especificación,
estado de salud, disponibilidad de imágenes y volúmenes con nombre, montajes bind y conflictos de puertos en el host.
Las comprobaciones remotas del host de destino permanecen explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración
cargada del daemon; recárguela después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lee la configuración pública del host y los digests de unidad para la release y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestigua una configuración privada instalada y autoriza una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala las configuraciones de host revisadas utilizando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprueba las subdirecciones emitidas de la mainnet de Monero frente a una billetera utilizando huellas digitales con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack>` | Revisa la release y el destinatario de un stack detenido. Pasar el digest devuelto a `--review` registra esa ubicación. |

Una decisión de ubicación identifica el destino. Verifique el estado de salud en tiempo de ejecución y los datos de la aplicación después del lanzamiento. [Ciclo de vida de releases](./releases.md)

## Ciclo de vida de aplicaciones {#app-lifecycle}

`omnitron watch` controla la observación del código fuente para una aplicación. Use `omnitron watch status <app>` para inspeccionar su registro, `omnitron watch suspend <app>` para mantenerlo en espera mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro para futuros cambios.

Estos comandos aceptan un argumento `[app]`. Sin ninguna aplicación,
operan sobre **todas** las aplicaciones administradas.

`start`, `stop` y `restart` utilizan salida de texto en 0.4.9. Rechazan `--json` y
`OMNITRON_OUTPUT=json` antes de iniciar una acción. Use `omnitron list --json`
para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación con nombre a través del daemon en ejecución. Un inicio de toda la flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pase `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recarga una aplicación supervisada con nombre un proceso hijo a la vez. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Use un nombre completo de aplicación como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de una recarga de proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, start y restart aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede comunicarse con el daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Use `omnitron stop all` para dirigirse a todas las aplicaciones administradas. Estas operaciones requieren un daemon que responda. Start y stop informan un fallo de conexión con un código de salida distinto de cero. En 0.4.9, restart puede devolver un código de salida 0 después de informar un daemon no disponible; confirme el estado observado de la aplicación en lugar de depender únicamente de ese código de salida. Si la conexión se interrumpe después de enviar la solicitud, inspeccione `omnitron list` antes de reintentar. Use `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste una
exclusión de aplicación en un stack habilitado. Un inicio de stack posterior o una recuperación al arranque
puede volver a iniciar esa aplicación. No utilice un recibo de detención exitoso como una
promesa de que un puerto o una identidad de carga de trabajo permanecen disponibles para un reemplazo.
`stack stop` registra una intención duradera para **todo el stack**; no sustituye
la exclusión de una aplicación mientras sus hermanas permanecen activas. El
[contrato de propietario con alcance](./backend-handoff.md#owner-compatibility) proporciona la
barrera de más bajo nivel, pero el ciclo de vida público por aplicación aún no expone
esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación y luego una por proceso de la topología |
| `omnitron status` | Resumen general del demonio (aplicaciones, tiempo activo, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Crea un proyecto inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y pila para su registro. |

Cancelar la confirmación de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para un nuevo [proyecto inicial](./projects.md#choose-a-project). Para espacios de trabajo existentes, siga la [guía de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas hijas de `omnitron list`.** Cada fila con sangría es
una entrada de la topología de procesos de la aplicación, y dos de sus columnas dicen
algo que un solo número no puede expresar.

Una entrada de pool —una que declara `instances > 1`— ejecuta varios
procesos y la fila imprime uno de sus PID, por lo que también muestra
su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha
desviado de lo que declara la topología, se muestra como `×1/2` en
amarillo; `doctor` informa la misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada contabiliza los reinicios de esa fila.
El supervisor mantiene un recuento de reinicios por hijo, y un pool no es un
hijo del supervisor, por lo que para una fila de pool la respuesta honesta es que no se
registra. `0` haría que «nunca reiniciado» y «no contabilizado»
parecieran idénticos.

`UPTIME` es el tiempo activo del proceso cuyo PID imprime la fila,
no el de la aplicación. Un hijo que se reinició hace una hora bajo una aplicación que
lleva una semana activa mostrará una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando usa los mismos recolectores acotados que **System** de Console. Un nodo con nombre se consulta a través de la malla autenticada. La salida JSON incluye el destino, los tiempos de recolección, la completitud y la instantánea completa. Inspeccione `snapshot.unanswered` para ver los fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo todas las mediciones exitosas.

El inicio de una pila también expone su resultado en JSON. `outcome: "confirmed"` requiere una pila en ejecución, todas las aplicaciones reportadas en línea y ninguna infraestructura o nodo faltante. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado de transporte deja el resultado sin confirmar. Inspeccione la pila y el historial de despliegue antes de repetir la solicitud.

## Supervisión {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián de backend. Consulte [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el alcance del sistema y los límites ante fallos del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Sigue los registros en tiempo real. Omita `[app]` para leer el registro propio del demonio.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas en tiempo real |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Una severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Use `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra por expresión regular del mensaje |
| `--file` | Lee desde archivos de registro (respaldo automático cuando el demonio está desconectado) |
| `--node <name-or-id>` | Lee registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Use el identificador completo de la aplicación para diagnósticos de producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o prefijo de ID único a través del registro y usa
el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file`
son mutuamente excluyentes. Omita `--node` para la máquina local. La salida JSON registra
el origen y el nodo; un resultado vacío no demuestra que no haya ocurrido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel de terminal interactivo que muestra en tiempo real el estado por proceso, CPU, memoria RSS
y recuentos de reinicios. Pulse `q` para salir; rechaza `--json`.

### `omnitron health [app]` {#omnitron-health-app}

Informe compuesto de salud del demonio y de las aplicaciones a partir de indicadores de `titan-health`.
Omita `[app]` para obtener el resumen completo del demonio; admite `--json` y finaliza con código distinto de cero
cuando el estado general está degradado o no es saludable.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea actual de CPU, memoria, latencia, contadores RPC y confirmación del almacenamiento
de métricas (`storage.status`). Admite `--json`.

| Opción | Efecto |
| --- | --- |
| `--local-postgres-waits` | Inspecciona las esperas agregadas y los contadores de tablas usando el perfil local de PostgreSQL del plano de control |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud informada por la aplicación, la disponibilidad declarada y la accesibilidad HTTP/TCP.
Un proceso activo o un HTTP 200 no pueden anular una comprobación de aplicación fallida. Sin un
nombre de aplicación, incluye todas las aplicaciones locales y la infraestructura declarada de la pila.

Use `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto
el modo legible como el modo JSON finalizan con estado 1 cuando alguna comprobación está degradada o no es saludable;
la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea contenedores Docker locales y hosts SSH registrados mediante
`OmnitronDiscovery.scanAll` para detectar procesos y contenedores gestionados por Omnitron
que aún no están registrados. Resulta útil al adoptar una flota existente.

## Escalado {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre
del proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar.
El recuento debe ser un entero seguro positivo. Un pool fijo acepta desde 1 hasta su
`maxInstances` configurado (el tamaño declarado cuando no hay un máximo configurado).
Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su
máximo configurado, o cuatro veces su tamaño inicial si se omite.

Esto modifica la membresía en tiempo de ejecución hasta el reinicio. No reescribe la configuración
de la aplicación; reiniciar restaura el tamaño declarado y el escalado automático permanece
activo. El resultado informa el recuento observado del pool seleccionado. Para agentes,
`omnitron --json scale <app> <count> --process <name>` devuelve la solicitud,
la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota su tiempo de espera o
su resultado es desconocido, inspeccione ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud
sin modificar la aplicación. Actualizar únicamente el backend no añade esta
capacidad a un propietario en ejecución.

## Diagnóstico {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Una pasada por toda la instalación que informa los problemas junto con la
evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del demonio,
porque un demonio cuyo esquema haya desaparecido sigue respondiendo a las RPC
perfectamente.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que
proviene, por lo que esta tabla coincide con la misma lista que usa la salida:

| Área | Qué examina |
| ---- | ----------- |
| `daemon` | Si responde, con qué rapidez, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de Linux RAID o NVMe. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, su salud, sus puertos publicados y contenedores desvinculados de la pila |
| `db` | Accesibilidad, las tablas que necesita el demonio, migraciones pendientes y una tabla que está inflada en lugar de ser simplemente grande |
| `build` | Fuentes más recientes que su resultado de compilación, fuentes nunca compiladas y un demonio más antiguo que la compilación que está ejecutando |
| `webapp` | Si se está sirviendo la consola y si su proxy alcanza al demonio |
| `logs` | Un mensaje que domina los errores del día; repetición dominante sin que un único mensaje destaque; líneas almacenadas dos veces; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede dispararse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo y no desde el demonio |
| `auth` | Qué métodos RPC responden sin credenciales y si el demonio es accesible fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, para que una omisión nunca sea silenciosa |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que
funciona como compuerta de CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se
informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra consigo cinco comprobaciones y un
demonio que no responde arrastra siete. Sin esa sección, una
omisión silenciosa y un resultado limpio se imprimen de forma idéntica, y apuntan a un
operador en direcciones opuestas.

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

`ok` significa «no se encontró nada»; `complete` significa «se
examinó todo». Una compuerta que solo lee `ok` no puede distinguir una instalación
saludable de una no examinada.

Los hallazgos llevan un `id` estable: `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, entre otros. Una entrada en `skipped` indica el
id bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación
informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo:
el demonio se niega a iniciarse con una configuración que no puede cargar,
en lugar de arrancar sin aplicaciones, por lo que este hallazgo es lo que un
`omnitron up` fallido en el directorio de ese proyecto le habría indicado. La
comprobación lee los archivos en lugar de preguntar al demonio, porque un
demonio que mantiene una configuración cargada horas atrás no puede saber si el
archivo ha sido editado desde entonces.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnóstico profundo para una aplicación: servicios expuestos, desglose
de memoria y solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderiza el grafo de dependencias de DI en vivo en lugar de la memoria y los servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (por defecto `mermaid`) |
| `--focus <token>` | Restringe el grafo a un token y su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (por defecto `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invoca un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando tienen aspecto de JSON; de lo contrario,
como cadenas.

### `omnitron env <app>` {#omnitron-env-app}

Muestra las variables de entorno resueltas para una aplicación (tras combinar las sobrescrituras de proyecto,
pila y por aplicación) con los valores secretos ocultados por defecto. Admite
`--json`.

| Opción | Efecto |
| --- | --- |
| `--reveal` | Muestra los valores secretos en texto claro (solo `admin`; llama a `OmnitronDaemon.revealEnv` y registra una entrada en el registro de auditoría) |

## Demonios remotos {#remote-daemons}

Use las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registra un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Elimina el registro |
| `omnitron remote list` | Lista los remotos registrados |
| `omnitron remote status <alias>` | Inspecciona los roles en ejecución, las observaciones del propietario y los procesos de aplicación |

## Operaciones de flota {#fleet-operations}

Agrega información entre todos los nodos remotos (y el daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |

Para un sistema Linux registrado, sigue [entrega y transición](./cluster.md#linux-system-delivery).
Para los activos de aplicación, consulta [preparación y publicación del gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, vigencia del lease, época y operaciones protegidas por destinatario. Admite `--json` |
| `omnitron cluster step-down` | Libera el lease actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la
configuración del daemon.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacena un secreto mediante entrada oculta en terminal o stdin |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Lee un secreto descifrado |
| `omnitron secret list` | Lista todas las claves (con los valores ocultos) |
| `omnitron secret delete <key>` | Elimina un secreto |

El daemon almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un daemon en ejecución es el propietario
de las escrituras en la bóveda. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omite el valor para introducirlo sin eco en una terminal, o proporciónalo desde una fuente
segura por stdin. La entrada está limitada a 64 KiB; se elimina un LF o CRLF final.
Se rechazan las entradas vacías y las fuentes conflictivas entre argumento posicional y `--stdin`. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los argumentos
del proceso pueden exponerlos. `secret get` imprime deliberadamente el valor; úsalo
solo cuando esa salida sea intencionada.

Mantén las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No coloques credenciales en archivos de código fuente,
paquetes de frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña de la bóveda, las copias de seguridad del estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través del
canal stdin SSH de Xec, en lugar de incrustar credenciales en los argumentos de los comandos.
El lease de despliegue existente sigue protegiendo esas operaciones. La configuración del nodo
se materializa en archivos privados (0600) para que las aplicaciones puedan reiniciarse de forma independiente
del controlador; un administrador de ese host puede leerlos. La salida de las migraciones
utiliza el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspecciona su registro antes de decidir si volver a ejecutarlas.

## Despliegue {#deployment}

### Despliegue y reversión de stacks {#stack-deployment-and-rollback}

Despliega una release compilada con `omnitron stack start <project> <stack> --release <id>`.
Para volver a una release anterior se utiliza ese mismo flujo de trabajo con el ID anterior
revisado. Siguen aplicándose la admisión, las comprobaciones de transferencia correspondientes y la disponibilidad. Para un stack local, consulta [Fijar un stack local](./releases.md#pin-a-local-stack) para obtener detalles sobre la preparación, el cambio controlado y la reversión.

`omnitron deploy app` y `omnitron rollback` se mantienen como rechazos explícitos: finalizan
con código distinto de cero sin modificar las aplicaciones. Su antigua ruta por aplicación podía reiniciar
el código actual, pero no podía instalar una versión solicitada ni restaurar un artefacto
anterior. Las mutaciones RPC correspondientes también se rechazan antes de realizar cambios en la base de datos
o en los procesos. Aceptar una etiqueta de estrategia en un registro histórico no implica ningún despliegue rolling, blue-green ni canary.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compila un artefacto de aplicación sin enviarlo ni iniciarlo. Para compilar una release
con commits de origen, manifiestos y compuertas de verificación, utiliza `omnitron release build`.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Muestra las direcciones onion de servicios ocultos de Tor para cada contenedor Tor en esta máquina,
o filtra por un único `[project]` y `[stack]`. Admite la opción global `--json`.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Infraestructura {#infrastructure}

Gestiona los contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisiona e inicia todos los servicios de infraestructura |
| `omnitron infra down` | Elimina los contenedores pertenecientes a la configuración independiente actual y conserva sus volúmenes. La opción heredada `--volumes` es rechazada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspecciona este host o resuelve un stack registrado y muestra sus contenedores locales u observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Muestra los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abre la consola de PostgreSQL del stack local o ejecuta una consulta SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abre la consola de Redis del stack local o ejecuta un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | Con `--stack`, revisa (`--dry-run`), ejecuta (`--review` + `--request-id` tras detener las aplicaciones con `--keep-infrastructure`) o inspecciona (`--status`) migraciones a través del propietario del stack registrado (`OmnitronProject`). Sin `--stack` en un ecosistema independiente, ejecuta los scripts `pnpm run migrate` del espacio de trabajo en orden de dependencias. Consulta [Migraciones de base de datos](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Vuelve a crear los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utiliza el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo del ciclo de vida del clúster. Las operaciones directas sobre contenedores verifican la propiedad y utilizan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Valida sin conexión una definición JSON y su grafo de dependencias. |
| `omnitron pipeline list` | Lista todos los pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crea una definición JSON o reemplaza su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Lee la revisión actual y la envía para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspecciona los pasos, intentos, estado y, opcionalmente, la salida retenida |
| `omnitron pipeline cancel <runId>` | Solicita la cancelación y espera a la ejecución correspondiente |

Todos los métodos RPC de pipeline requieren `admin`. Los parámetros son datos, no sustituciones de origen. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulta [Automatización Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos o, sin argumentos, de cada base de datos de stack aprovisionada localmente |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de los objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de un stack |
| `omnitron backup full` | Recorre las bases de datos de los stacks, los buckets de MinIO declarados, las claves Tor y el estado del demonio en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, stack, destino y bucket |
| `omnitron backup restore <id>` | Restaura en el origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, todas (`all`) las bases de datos o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configure una
[exclusión de base de datos programada](./configuration.md#scheduled-database-exclusions)
en el demonio propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copia de seguridad manual. Su salida JSON incluye los campos cargados
`scheduledDatabaseExclusions` y `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Use el proyecto y el stack explícitos para las copias de seguridad de recursos. La infraestructura retenida
mientras los escritores de la aplicación están detenidos sigue siendo direccionable. El demonio verifica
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

La creación y la restauración requieren un administrador. Los clientes CLI y Console comparten el
contrato Netron `OmnitronBackups`; `createArtifactBackup` acepta
`{ project, stack, kind: 'storage-objects', bucket }` o
`{ project, stack, kind: 'tor-keys' }`.

Una pasada `full` informa sobre cada destino de forma independiente, incluidos los inventarios de buckets no declarados
y los fallos. Cubre los recursos aprovisionados en el demonio receptor;
no contacta automáticamente con demonios remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados del stack. La captura explícita de artefactos puede nombrar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos se transmite a través de la canalización compartida de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio de credenciales privado; las credenciales no aparecen en
los argumentos de comando del host. Una instantánea se publica solo después de la transferencia y la validación del
archivo. Los cambios de inventario durante la copia, los nombres de objetos no compatibles y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Detenga los escritores cuando se requiera consistencia de aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, concilie el destino antes de reanudar los escritores.

Los volcados de bases de datos utilizan un archivo de preparación privado y un único plazo límite para el proceso local,
la compresión, las escrituras de archivos y la publicación. El presupuesto predeterminado de transferencia de base de datos es de
30 minutos por volcado o restauración. Configúrelo en cada demonio, como se describe en
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de manera exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
nombra el archivo y la incertidumbre. Inspeccione esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite confirme de manera duradera
la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o un
fallo al eliminar el archivo retiene el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un estado de salida de la CLI
distinto de cero. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen los datos de diagnóstico faltantes de un índice vacío y siguen
mostrando los stacks sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada
programada fallida previamente permanece como advertencia en una consulta de estado que, por lo demás, es exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de base de datos junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos de inicio personales de `psql` y se detienen en el primer error
SQL. Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantenga los escritores detenidos e
inspeccione el destino antes de decidir si restaurar nuevamente o recuperar de
otra manera.

Que un cliente Docker local finalice no demuestra que su comando dentro del contenedor se haya
detenido. La canalización informa la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este demonio;
las transferencias de S3 y los archivos Tor tienen límites independientes. Las anulaciones por base de datos y la
terminación verificada de `exec` dentro del contenedor no están implementadas.

### Inspeccionar y conciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operación existente
`OmnitronBackups`. Utilizan los mismos recibos que el controlador;
no existe un registro de trabajos de CLI separado.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista los intentos de copia de seguridad y restauración sin finalizar. Con un UUID completo
lee ese intento, incluido su historial terminal. La inspección es de solo lectura.
La cancelación y la conciliación requieren un administrador y la revisión exacta
que se inspeccionó. Una revisión obsoleta falla sin obtener una más nueva y
repetir la acción.

`reconcile` observa la misma ejecución; nunca repite un volcado ni una restauración.
`cancel` solicita al propietario que detenga ese intento y espera su confirmación acotada.
Una conciliación exitosa puede devolver una copia de seguridad **fallida**: eso significa que se confirmó su
ejecución detenida, no que se haya creado un archivo. Un resultado inacabado o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo completo
en el error JSON. Un intento no revisado conserva su reserva de recurso. Ninguno de los comandos promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos expirada lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lea su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución terminó. Un recibo `unknown` significa que el plazo límite
transcurrió y la ejecución aún necesita conciliación. El UUID de operación vincula el
recibo con el diagnóstico del demonio con la fase de transferencia y el recuento de bytes del
archivo. En compilaciones anteriores, busque la pasada programada coincidente o el error del demonio
cuando un recibo solo informe `BACKUP_FAILED`.

### Revisar una copia de seguridad desconocida {#backup-unknown-review}

**Disponible desde Omnitron 0.4.13.** Cuando la conciliación del ejecutor no puede establecer el
resultado de una copia de seguridad de base de datos, un administrador puede usar `omnitron backup acknowledge`
para permitir una nueva copia de seguridad sin afirmar que la anterior tuvo éxito, falló o se detuvo:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

El comando registra el actor autenticado, el motivo, la marca de tiempo y la revisión
revisada en el recibo original. Su estado permanece en `unknown`; no hay
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación
sin resolver permanecen intactos. El antiguo ID de operación no puede volver a ejecutarse. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la conciliación nativa confirme que la ejecución anterior se detuvo o está ausente.
El controlador rechaza la revisión mientras aún posee el intento o está preparando una
transferencia de tiempo de ejecución. `backup operations` continúa mostrando los intentos desconocidos revisados.

Un estado de salida cero confirma únicamente que la revisión se registró. Después de una respuesta
interrumpida, inspeccione el recibo original en lugar de repetir la decisión con una
revisión más reciente. La cancelación y la conciliación conservan sus propias comprobaciones de resultados.

Para un controlador anterior a este RPC, `--offline` utiliza el mismo diario de operaciones.
Requiere que todos los servicios administrados estén detenidos mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia de proceso nativo, y un tiempo de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepare
la ventana de mantenimiento y la reversión antes de usar esta ruta; el comando en línea normal
no requiere apagado en un controlador capaz.

Una vez registrada una revisión, la selección de tiempo de ejecución, el reemplazo de backend y la recuperación
rechazan un controlador que no pueda conservar su historial y la restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del demonio; no se ejecutan mientras el demonio está inactivo.
La captura activa, la restauración y la retención programada bloquean la transferencia del backend. La preparación
pausa la admisión de programaciones, y una transferencia abortada vuelve a habilitar las programaciones persistidas.

Omnitron 0.4.9 también delimita las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que la eliminación de archivos grandes no detiene
los RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos independientes
siguen siendo independientes. Una eliminación se confirma solo después de que sus archivos y
su entrada de índice se hayan eliminado. En caso de fallo, inspeccione el ID informado antes de reintentar:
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
que pueden ejecutar o no un demonio.

| Comando | Efecto |
| ------- | ------ |
| `omnitron node list` (alias `ls`) | Nodos registrados y última conectividad observada. `--json` devuelve los ID completos en `data.nodes`. |
| `omnitron node add ...` | Registra un nodo (consulta las opciones a continuación) |
| `omnitron node update <id> ...` | Actualiza un nodo |
| `omnitron node remove <id>` (alias `rm`) | Elimina un nodo |
| `omnitron node check [id]` | Comprobación de conectividad (todos los nodos si se omite) |
| `omnitron node ssh-keys` | Lista las claves SSH disponibles en `~/.ssh/` |
| `omnitron node reconcile <node>` | Inspecciona métricas históricas no verificadas; solo para administradores |
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker inscrito. Requiere un administrador. |

Usa `omnitron --json node list` para la automatización de la flota. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene ninguna observación. El mismo comando funciona con controladores anteriores.

Las herramientas de navegador y CLI que interpretan resultados sin procesar de comprobación de nodos pueden importar
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` y los tipos `OmnitronCheck` /
`OmnitronFinding` desde `@omnitron-dev/omnitron/node-check`. Clasifica
cada observación en `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
de modo que los tiempos de espera agotados de SSH o las salidas mal formadas nunca se interpreten erróneamente como `not-installed` o
`not-running`.

Para la autenticación por clave SSH, el registro de nodos conserva una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una elección explícita de credenciales. Las claves en línea existentes se trasladan a la bóveda durante el inicio. Si la bóveda no está disponible, se conserva la credencial original para su recuperación y el controlador informa de la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las muestras
de origen retenidas con PostgreSQL utilizando la marca de tiempo original, el valor y las etiquetas
normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la transacción
de almacenamiento durable de Titan. El origen acepta la prueba únicamente después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` toma el valor predeterminado `1` y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye conteos, filas de origen sin resolver y un objeto
`continuation`. Reanuda sus valores `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Después de un acuse de recibo fallido, reintenta con el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo más antiguo sin
entradas no verificadas responde como una operación sin efecto (no-op). Para un nodo más antiguo con brechas, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta código SSH
silenciosamente. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Opciones de `omnitron node add` {#omnitron-node-add-flags}

| Opción | Obligatoria | Predeterminado |
| ------ | ----------- | -------------- |
| `--name <name>` | sí | — |
| `--host <host>` | sí | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (o `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Solicitud oculta en terminal o lectura desde tubería |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

Con `--ssh-secret-stdin`, una terminal interactiva muestra una solicitud enmascarada: **Enter**
envía la contraseña o frase de paso de la clave, y **Ctrl+C** cancela sin modificar el nodo.
Una tubería se lee hasta EOF; se elimina un salto de línea LF/CRLF final, mientras que los espacios se conservan.
La entrada está limitada a 64 KiB. Los secretos nunca son argumentos de línea de comandos.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

En `node update`, el secreto pertenece al método de autenticación registrado del nodo, a menos que
`--ssh-auth` lo cambie explícitamente. De este modo, un nodo existente autenticado con clave recibe una
frase de paso de clave sin necesidad de repetir `--ssh-auth key`.

## Webapp (interfaz de consola) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene la Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin modificar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para CLI y demonio. Start utiliza
el socket de administrador local del demonio en servicio y sus puertos configurados y
política de publicación. Status y stop inspeccionan Docker de forma independiente, por lo que un backend
con fallos no impide detener su Console. Una actualización del entorno de ejecución revisada y activa
reserva los cambios de Console hasta que su recibo alcanza un estado terminal.
Estas operaciones locales del ciclo de vida utilizan bloqueo nativo de macOS/Linux.

Los cinco comandos admiten `--json` global. La salida de build incluye `distPath` y
`durationMs`; se captura la salida del subproceso del compilador. Start informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; stop informa `stopped` y
`autoStart`. Un valor `autoStart` nulo significa que no existía ninguna configuración guardada del demonio para
actualizar. Open espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició primero Console.

Los errores del ciclo de vida distinguen `outcome: "not-started"` (por ejemplo, el demonio
está ausente), `"unknown"` (la operación del contenedor falló y puede haber realizado cambios
parciales), y `"applied"` (la acción de Console se completó, pero un paso posterior,
como abrir el navegador del sistema, falló). Un resultado aplicado
no es una reversión. Inspecciona `omnitron --json webapp status` antes de reintentar.


## Base de conocimientos (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimientos |
| `omnitron kb status` | Estado de salud y estadísticas del índice de la KB |
| `omnitron kb query <question>` | Prueba una consulta contra la KB |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ------ | ----------- |
| `0` | Éxito |
| `1` | Fallo general (error de RPC, error de configuración, etc.) |
| `2` | Demonio no accesible |
| `3` | Autorización fallida |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agente.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — redirige la salida a jq para cualquier
  comprobación automatizable en scripts.
- **`omnitron logs my-app -f --grep error`** — acota el seguimiento sobre un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — ten en cuenta la
  cadena JSON entrecomillada para el argumento.
- **`omnitron status` antes de `up`** — comprobar lo que ya está en
  ejecución evita un doble inicio accidental.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con formato visual; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del entorno de ejecución.
Consulta [Lanzamientos y verificación](./releases.md) para ver los comandos de compilación, atestación,
transferencia al almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales de los stacks, la
accesibilidad de los nodos y los recuentos de aplicaciones junto a sus últimos despliegues registrados.
`--json` contiene la misma evidencia. El código de salida `2` señala una respuesta incompleta,
incluida una identidad de lanzamiento actual no reportada; no debe interpretarse como
"nada desplegado". `release list` y `show` describen artefactos del controlador
e historial de auditoría, no una afirmación de que esos artefactos estén ejecutándose actualmente.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo
lectura de los archivos retenidos de cada stack, el bootstrap y la compilación del framework
reportada. No reinicia aplicaciones ni modifica su evidencia de lanzamiento. El SHA-256 del archivo
y el conteo de bytes identifican cada lanzamiento coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodo no disponibles permanecen visibles. JSON guarda estos
resultados en `installed`, separados de los recibos de lanzamiento verificados y del historial de auditoría.
Un bootstrap coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para lectores (viewers) y está acotada por límites de nodo, archivo y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y guarda su contraseña generada en la bóveda; `--show` y `--census` la inspeccionan. `--remove` requiere el id de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee el bloqueo de mantenimiento de la pasarela por defecto. `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un demonio remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones de Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y resúmenes (digests). Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote y comienza la calificación. `--stage` distribuye compilaciones del catálogo coincidentes. `--apply` envía el plan después de que cada nodo califique. `--wait` sigue la calificación o la activación. Usa `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización revisada del backend gestionado en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Usa `--wait` para seguirlo. |
| `omnitron fleet rollout reconcile <id>` | Comprueba un resultado incierto frente a la evidencia actual del nodo. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo sucio requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto de la bóveda sin imprimir su valor. `--bytes` acepta 16–1024, valor por defecto 32; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves de la bóveda sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera una contraseña RPC emparejada y un valor de autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin cambiarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Se rechazan las claves de configuración de credenciales. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines ambas opciones de cursor. `--limit` acepta 1–500, valor por defecto 50. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un
censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas,
y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la
política del proyecto antes de aplicar la limpieza.

Los recibos de planes de flota exponen `backupOperations` de cada objetivo. La CLI y Console
muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados
permanecen disponibles. Un intento finalizado no necesita cancelación; los intentos activos modificados o
nuevos requieren una nueva revisión. La reversión automática no conlleva permiso
para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere la
activación de un paquete a partir de su recibo. Use el recibo producido por la operación
correspondiente; la recuperación no es un lanzamiento nuevo ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a las pilas
de aplicaciones. `status` lee la generación configurada y la observada; `recover` recupera una
publicación interrumpida. Las operaciones basadas en manifiestos utilizan la generación esperada
para comprobaciones de comparación e intercambio, de modo que un plan obsoleto no pueda sobrescribir un estado más reciente del propietario.
Consulte `omnitron infra ingress --help` para ver las operaciones disponibles y proporcione
el manifiesto JSON perteneciente al host y al propietario previstos.

Para una ventana de mantenimiento controlada, conserve los dominios, TLS y
puertos reservados del propietario y use `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta.
Valide y aplique antes de cambiar sus servicios o montajes estáticos. HTTPS devuelve
`503`, `Retry-After: 60` y `Cache-Control: no-store`; los demás propietarios mantienen sus
rutas. Conserve la generación anterior y la revisión del propietario de mantenimiento para
`infra ingress restore`. Abra el tráfico únicamente después de que pasen las comprobaciones privadas de preparación.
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

Consulte [Acceso a Console](./access.md) para obtener información sobre la entrada de contraseñas, la paginación de cuentas y los cambios de rol atómicos. Consulte [Espacio de trabajo SSH](./terminal.md) para ver los pins de host verificados de forma independiente, la propiedad de las sesiones y la desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporcione `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación del propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del daemon en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un prompt oculto o stdin |
| `omnitron access role` | Cambio de rol con comparación e intercambio y revocación de sesiones |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en la huella digital de un host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este invocador |
| `omnitron terminal close` | Cierra una terminal propia |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones comprobadas utilizan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulte [Espacio de trabajo de archivos](./files.md) para ver indicadores, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado de la pila incluye un `stopOperation` duradero con confirmación por nodo.
Una respuesta perdida queda sin confirmar y la CLI finaliza con error hasta que cada nodo requerido
confirme la detención. Consulte [detenciones confirmadas de pilas](./projects.md#confirmed-stack-stops)
para ver reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Daemon](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada
  comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
