---
sidebar_position: 3
id: "es/omnitron/cli"
slug: "/es/docs/omnitron/cli"
title: "Referencia de la CLI"
description: "Consulta comandos por tarea, inspecciona qué autoriza una revisión y encuentra la guía de operador correspondiente."
locale: "es"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# Referencia de la CLI {#cli-reference}

`omnitron <command>` es el binario único. Los comandos de gestión usan Netron RPC
a través de `~/.omnitron/daemon.sock`. Los comandos locales de compilación, configuración
y migración se ejecutan en el proceso de la CLI; las migraciones de aplicaciones pueden
ejecutarse sin un daemon en ejecución.

Usa `omnitron <group> <command> --help` para consultar las opciones en tu instalación. Esta página sigue la [revisión de origen en el índice de la API](../reference/api-index.mdx). Algunos comandos requieren un controlador más reciente que el incluido en un paquete publicado.

## Comprueba un nodo en ejecución {#check-a-running-node}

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
| ¿Es reciente la observación? | Comprueba **Owner RPC**, la antigüedad de la observación y la época del propietario antes de interpretar el estado del proceso. |
| ¿Por qué una aplicación en ejecución no tiene PID? | Un grupo puede tener varios procesos. Amplía tu terminal y lee las filas de procesos con sangría para ver sus nombres, estados y PID. Un guion significa que no se proporcionó ningún PID para esa fila. |
| ¿Está lista la aplicación para atender solicitudes? | Usa `omnitron stack status <project> <stack>` para confirmar el estado de salud y la versión. Un proceso en línea aún puede estar esperando una dependencia. |

Los pares más antiguos pueden omitir una versión o procesos secundarios. Trata `not reported` como evidencia faltante. Para automatización, solicita `omnitron --json remote status edge` e inspecciona los roles y las generaciones de aplicaciones devueltos.

## Inspecciona un stack {#inspect-one-stack}

Elige una pregunta e introduce los nombres de `omnitron stack list`. Este
generador solo da formato a comandos de solo lectura. Los nombres permanecen en tu navegador.
Ejecuta tú mismo el comando resultante contra el controlador previsto.

<StackInspection hydrate="visible" locale="es" />

Por ejemplo, comienza con una instantánea y luego espera dos observaciones saludables
de los mismos procesos. Cambia `reports` y `dev` por tu proyecto y stack.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**¿Por qué esperar dos veces?** Un reemplazo puede entrar en línea entre observaciones.
La CLI comprueba la generación, el PID y el recuento de reinicios de cada proceso, junto
con la evidencia de versión, lanzamiento e infraestructura. Un cambio de identidad
inicia un nuevo par de observaciones. Un tiempo de espera agotado deja el stack intacto.

Si falta un requisito previo, [inspecciona los cambios planificados](#stack-management)
antes de decidir iniciar. Para una transferencia remota, compara la operación
con el [registro de despliegue](#trace-a-deployment). También puedes
[comprobar el mismo alcance en Console](./console.md#workspace-and-stack-scope).

## Opciones globales {#global-options}

| Opción / Variable de entorno              | Efecto                                                         |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | JSON legible por máquina; suprime indicadores de carga y estilos |
| `--version`                               | Imprime la versión de la CLI                                   |
| `--help`                                  | Ayuda por comando                                              |

Los comandos que admiten `--json` devuelven un resultado `{ "ok": true, "data": ... }`
en stdout; los errores usan `{ "ok": false, "error": ... }` en stderr. La salida legible por máquina
es un contrato de acción explícito. Los comandos no compatibles rechazan el indicador **antes
de cargar o ejecutar su acción**, con salida `2`, código
`JSON_OUTPUT_UNSUPPORTED` y `outcome: "not-started"`; no realizan la
operación para luego quejarse de su salida. Esto también se aplica a
`OMNITRON_OUTPUT=json`, comandos anidados y alias.

Un comando JSON declarado que retorna sin un resultado informa
`JSON_OUTPUT_CONTRACT_VIOLATION` y `outcome: "unknown"`. Su operación puede haberse
completado: inspecciona el estado antes de reintentar. Los comandos finitos validan su salida
y vacían stdout y stderr antes de salir, de modo que las exportaciones de registros grandes permanecen completas
al redirigirse mediante tubería a otro proceso. Comprueba tanto el resultado JSON como el estado de salida.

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
| **Stack** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Ciclo de vida de la aplicación** | `start`, `stop`, `restart`, `reload` |
| **Información** | `list` (alias `ls`), `status`, `config`, `init` |
| **Supervisión** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Escalado** | `scale` |
| **Diagnóstico** | `doctor`, `inspect`, `exec`, `env` |
| **Esquema de base de datos** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Remoto** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Flota** | `fleet status`, `fleet health`, `fleet metrics`, [entrega en sistema Linux](./cluster.md#linux-system-delivery), [preparación de gateway](./releases.md#prepare-gateway) |
| **Clúster** | `cluster status`, `cluster step-down` |
| **Secretos** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Despliegue** | `deploy app`, `deploy build`, `rollback` |
| **Infraestructura** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Pipelines** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Copia de seguridad** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Nodos** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Acceso** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Aplicación web** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Base de conocimiento** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Espacio de trabajo de topología {#topology-workspace}

`omnitron topology refresh <project> [stack]` captura explícitamente declaraciones de
dependencias de arranque en SQLite privado sin iniciar aplicaciones. Requiere permisos de administrador,
usa procesos lectores separados acotados y devuelve fallos por aplicación mientras
conserva los últimos metadatos correctos. Las lecturas del grafo siguen estando disponibles para los lectores.
Actualiza después de recompilaciones de aplicaciones o dependencias; inspecciona los tiempos de origen/captura y
las advertencias de cobertura con `project topology` o `topology show`.

Usa `omnitron topology refresh <project> <stack> --release <id>` para leer las
declaraciones de un candidato preparado para un stack local de propiedad independiente.
El administrador puede capturarlas mientras la versión anterior está en ejecución. Consulta
[preparación de versiones locales](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` lee la ubicación configurada, deseada y observada.
`export` escribe JSON portátil; `draft <project> <stack> <file>` guarda un
borrador protegido por revisión; `plan` lo valida; `apply <project> <stack> <plan-id>`
acepta ese objetivo. La aceptación no cambia la configuración ejecutable ni ejecuta una
migración. Consulta [revisión, permisos y límites de topología](./topology.md).

## Migraciones de base de datos {#database-migrations}

`omnitron migrate [status|verify|up|down]` usa `omnitron.migrations.ts` por
defecto. `--config` selecciona una configuración; `--daemon` selecciona explícitamente la
base de datos del daemon. `up --dry-run` previsualiza, `up --to NAME` selecciona un prefijo y
`down --steps N` revierte un sufijo. `verify` sale con 2 cuando la integridad es
desconocida o no coincide. `up` y `down` directos requieren una instalación independiente. Para un cambio de esquema de controlador en clúster, usa el flujo de trabajo de esquema de backend revisado. Consulta [configuración y recuperación de migraciones](./migrations.md).

## Reemplazo de backend {#backend-replacement}

`backend status --json` informa si el demonio en ejecución admite la ejecución residente. `backend upgrade <sealed-dist> --check` valida un artefacto candidato y uno de reversión. Sin `--check`, reemplaza únicamente un backend en modo residente. `backend abort <checkpoint>` cancela la preparación antes del retiro; `backend recover <checkpoint>` rechaza desplazar a un backend activo no relacionado; puede conciliar un sucesor verificado cuando se interrumpió la publicación de la selección de inicio.

`omnitron backend install <sealed-runtime>` copia una versión verificada en almacenamiento permanente sin activarla. `omnitron backend installation --json` informa su selección de inicio y cualquier activación inconclusa. `omnitron backend select <sha256>` selecciona una versión instalada únicamente mientras el backend y el propietario de ejecución están detenidos. Las instalaciones en ejecución usan `backend upgrade`; este confirma la selección tras alcanzar el estado listo y preserva la reversión. El lanzador estable es `$OMNITRON_HOME/runtime/bin/omnitron`.

El lanzador sigue a la CLI seleccionada mientras conserva el arranque de gestión independiente para recuperación. Si una actualización previa dejó el lanzador en una versión anterior, ejecute `omnitron backend launcher --json` con la CLI actual. Esto verifica el entorno de ejecución instalado seleccionado y actualiza el lanzador de forma atómica bajo el bloqueo de instalación. No selecciona un backend distinto ni reinicia servicios o aplicaciones, y rechaza una activación inconclusa. Las llamadas rutinarias de ayuda y versión leen la selección privada sin repetir la admisión completa del artefacto del backend; los inicios y las transiciones del backend siguen verificando el entorno de ejecución sellado completo.

Antes de programar un reinicio del propietario, instale el candidato y luego ejecute su CLI contra la instancia.

```sh
omnitron --json backend select <installed-sha256> --check
```

El resultado identifica las versiones actual y propuesta y el alcance de la migración. Puede ejecutar esta comprobación mientras las aplicaciones están en línea. La selección repite las comprobaciones bajo el bloqueo de instalación después de que el backend y el propietario se hayan detenido. Un trabajador supervisado de forma independiente con la coordinación de clúster deshabilitada compara su registro completo de migraciones de SQLite en ambas versiones. Los controladores, los trabajadores inscritos y las instalaciones sin un rol gestionado comprobado comparan ambos registros. Las migraciones de trabajador modificadas requieren una transición de datos independiente. Una comprobación exitosa de selección en frío no establece la compatibilidad con el propietario activo. Use `backend upgrade --check` para tomar esa decisión.

La revisión en caliente del backend requiere `backendHandoffReviewProtocol: 1` en el controlador y en el guardián. `backend upgrade <sealed-dist> --check --json` informa el controlador revisado, el resumen criptográfico de configuración y los intentos exactos de respaldo. La aplicación puede cancelar únicamente esos intentos propios mediante sus revisiones de diario. El candidato sigue validando el punto de control congelado antes del retiro; la revisión no publica un certificado de recuperación. Los resultados desconocidos y los nuevos intentos de respaldo bloquean la transición. Una actualización independiente realiza una admisión nueva en ese comando; un `--check` separado es una inspección, no una aprobación persistente. Los planes de flota y local-sync conservan su autoridad revisada entre llamadas.

Para los servicios independientes admitidos, `omnitron backend guardian prepare <sealed-runtime>` registra un plan de transición privado. `omnitron backend guardian apply <plan>` lo aplica o reanuda manteniendo el propietario de ejecución y los procesos de aplicación. La versión de backend existente se restaura bajo el guardián actualizado.

`omnitron backend schema prepare <sealed-runtime>` lee la base de datos maestra y guarda un plan para adiciones compatibles revisadas explícitamente. `omnitron backend schema apply <plan>` lo aplica o reanuda bajo el bloqueo compartido de migración. Después de una reversión, `prepare <sealed-runtime> --from-plan <applied-plan>` vincula la misma expansión ya aplicada a un candidato corregido, comprobando los entornos de ejecución originales y el historial exacto de la base de datos. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` requiere ese plan aplicado exacto para una actualización o reversión entre sus dos versiones selladas. Se rechazan los puentes heredados, las definiciones modificadas, las bases de datos ajenas y las transiciones de esquema de nodo local.

**Desde Omnitron 0.4.13:** `backend select <installed-sha256> --schema-plan <applied-plan>` admite una selección en frío después de una expansión maestra ya aplicada. Comprueba el recibo privado publicado, las versiones selladas originales, la base de datos real y el historial completo de migraciones. Un candidato posterior debe tener exactamente el mismo árbol de migraciones maestro y de nodo que el destino del plan. El comando solo inspecciona la base de datos; ni aplica migraciones ni aprueba una nueva expansión. La selección real sigue requiriendo que el backend y el propietario estén detenidos. `--check` también realiza la revisión ordinaria de infraestructura y puede rechazarse mientras otra operación permanezca sin resolver.

Use la CLI del candidato para `backend upgrade --check`. Comprueba los contratos de ciclo de vida declarados por el propietario antes de drenar o delegar; un propietario incompatible requiere una transición de propietario planificada. `backend status --json` incluye `execution.ownerCapabilities` cuando el backend las informa.

### Recuperarse tras un fallo del propietario de ejecución {#recover-after-an-execution-owner-crash}

Una salida anómala del propietario puede dejar procesos de aplicación vivos. Un nuevo propietario no puede adoptar sus identificadores de proceso nativos, y el inicio ordinario rechaza un recibo anómalo del mismo arranque. Conserve la evidencia del fallo y prepare un drenaje y una reversión específicos del nodo antes de detener las aplicaciones supervivientes.

En macOS con launchd, o en Linux con servicios del sistema systemd, `omnitron backend owner-reconcile prepare <worker-pids>` sella un plan de recuperación privado. Proporcione cada PID de aplicación, trabajador y descendiente registrado antes del fallo como una lista separada por comas, incluidos los procesos que no son de Node. El plan vincula los ciclos de vida de los procesos, el arranque del host, los servicios configurados, el diario del controlador y el recibo de propietario anómalo. Linux también registra los cgroups configurados; macOS registra el dominio launchd, la sesión de arranque nativa, los descendientes observados y sus grupos de procesos retenidos. El comando escribe únicamente registros privados de plan/sellado; no abre SQLite, no detiene servicios ni envía señales a las aplicaciones. Los planes modificados o heredados sin sellar requieren una nueva preparación.

Después del drenaje aprobado por separado, `omnitron backend owner-reconcile acknowledge <absolute-plan>` requiere que las identidades del antiguo propietario estén muertas, ambos servicios configurados detenidos, los grupos de propiedad observados vacíos, cada ciclo de vida registrado desaparecido y los sockets de ejecución ausentes del kernel. Las observaciones desconocidas o incompletas, o cambios en la configuración, el diario, la sesión de arranque o el plan rechazan la recuperación. Solo se puede eliminar un socket de propietario obsoleto comprobado. El recibo anómalo original se archiva; nunca se modifica para afirmar un apagado limpio.

En macOS, esta prueba cubre las identidades proporcionadas, los descendientes observados y los grupos de procesos retenidos. Los usuarios ordinarios de launchd no tienen una contención equivalente a cgroups: un proceso ya desvinculado y reasignado a otro padre que nunca se haya registrado en esa cohorte no puede descubrirse de forma fiable. Incluya los descendientes registrados de forma independiente y audite el drenaje; no trate una búsqueda vacía por nombre de proceso como evidencia. Todas las observaciones nativas de `ps`, `launchctl`, `sysctl` y `lsof` deben tener éxito.

La barrera de arranque de macOS usa `kern.bootsessionuuid`, compartida con la inspección del ciclo de vida de los procesos. El texto histórico de `kern.boottime` puede variar mientras el mismo kernel sigue ejecutándose; una marca de tiempo modificada nunca demuestra un reinicio. Un recibo heredado sucio necesita conciliación explícita incluso cuando su texto difiere. Un plan nuevo vincula el UUID actual mientras conserva el recibo original completo y su hash. Los planes antiguos basados en texto de tiempo de arranque deben prepararse de nuevo. Los recibos heredados genuinamente limpios siguen siendo elegibles para el inicio normal. Las identidades de escritor de registros heredadas o malformadas permanecen sin confirmar mientras su PID esté vivo; los diagnósticos explican la incertidumbre y la recuperación solo avanza una vez establecida la terminación nativa.

Un propietario de reemplazo compatible consume el reconocimiento una sola vez bajo un bloqueo del kernel antes de iniciar las aplicaciones. Linux usa `flock`; macOS usa su `lockf` nativo. Node conserva el descriptor de archivo bloqueado después de que el asistente sale; la muerte del proceso lo libera sin eliminar un archivo de bloqueo ni confiar en un PID obsoleto. Un registro de consumo duradero también evita la repetición cuando falla la publicación final del reconocimiento. Estos registros privados protegen contra condiciones de carrera accidentales y recuperaciones interrumpidas; no son atestaciones contra otro proceso con el mismo UID del sistema de archivos.

Un inicio fallido requiere un plan nuevo y nueva evidencia nativa. Un entorno de ejecución anterior sin este contrato de recuperación puede restaurarse solo después de que un reemplazo haya completado un apagado genuinamente limpio. No prometa una reversión incondicional a un binario antiguo después de otro fallo del propietario. La adopción automática de procesos huérfanos no está implementada.

Consulte [requisitos, primera transición y recuperación](./backend-handoff.md).

## Actualizaciones del entorno de ejecución local {#local-runtime-updates}

`omnitron runtime` se encarga de la verificación de artefactos nativos. `omnitron runtime update`
se encarga de la transición revisada de la supervisión local, Console y los stacks registrados.

| Comando | Resultado |
| --- | --- |
| `omnitron runtime verify <directory>` | Verifica los archivos sellados, enlaces, bits de ejecución y compatibilidad del host sin ejecutar el candidato |
| `omnitron runtime update prepare <runtime>` | Instala el candidato verificado y registra la instalación actual, las selecciones de stack, la infraestructura y el plan de recuperación |
| `omnitron runtime update apply <digest>` | Vuelve a comprobar y aplica una vez ese plan SHA-256 exacto |
| `omnitron runtime update status [digest]` | Lee el comprobante duradero sin conexión. Si se proporciona un digest, también comprueba el candidato instalado. |
| `omnitron runtime update reconcile <digest>` | Acepta un candidato en servicio completamente observado sin detener, iniciar ni reproducir una operación |
| `omnitron runtime update recover <digest>` | Libera una admisión interrumpida antes del apagado, o restaura e inspecciona la instalación anterior tras una transición de procesos |

Para consultar el progreso durante una actualización local, ejecuta `omnitron runtime update status`.
Los agentes pueden usar `omnitron --json runtime update status --journal`
para leer el comprobante incluso cuando el daemon está caído o el candidato no está disponible.
`receipt.phaseEnteredAt` registra la primera vez que el actualizador entró en cada fase.
Para obtener una ruta ejecutable verificada, solicita `omnitron --json runtime update status <digest>`.

Ejecuta Xec desde un checkout limpio de Omnitron para preparar la actualización.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Revisa el alcance devuelto, las condiciones de disponibilidad y las limitaciones de recuperación antes
de aplicarlo. `pnpm exec xec update local-sync --review <digest>` realiza la
transición y puede reiniciar las aplicaciones listadas. Inspecciona
`pnpm exec xec update local-sync --status` tras una respuesta interrumpida; no
repitas una operación incierta. Si el candidato ya sirve el estado
revisado, usa `pnpm exec xec update local-sync --review <digest> --reconcile`.
La restauración utiliza `pnpm exec xec update local-sync --review <digest> --rollback`.
El directorio de caché debe ser privado para el usuario actual. Xec reutiliza un
entorno de ejecución verificado para el mismo commit y productor nativo de Node; un checkout modificado requiere
una nueva preparación. En el checkout de desarrollo, también detecta la compilación
de lanzamiento local completada para ese commit, plataforma, arquitectura y versión de Node exactos.
Los bytes se verifican localmente antes de usarse, sin otra compilación, copia de archivo ni
solicitud de CI. Un artefacto seleccionado no válido falla la verificación en lugar de recurrir
silenciosamente a una compilación diferente. La preparación no activa el entorno de ejecución.

**Desde Omnitron 0.4.13:** la preparación del host conserva la prueba de sistema de archivos
local al proceso de su destino verificado. La reutilización comprueba la identidad, los permisos,
la propiedad y la hora de cambio de cada entrada sin volver a leer el mismo contenido. Un archivo,
enlace o manifiesto modificado invalida esa prueba; restaurar los bytes anteriores no puede revivirla.
Un proceso nuevo o una copia distinta se verifica de forma independiente. Una ruta serializada y un
SHA-256 nunca autorizan omitir la verificación.

El empaquetado copia hasta cuatro paquetes independientes juntos. La instalación vacía
a disco hasta 16 archivos regulares juntos y luego los directorios después de sus descendientes. Cada
fase espera a su E/S admitida antes de devolver un fallo, y la instalación
se publica solo después de que la verificación y la durabilidad tengan éxito. Estos límites reducen
el trabajo en serie sin cambiar la admisión de copias de seguridad, estado activo ni reversión.

En las compilaciones del repositorio de Omnitron que contienen `1ffcb13c`, `local-stage` devuelve el
comprobante de instalación en cuanto se instala el entorno de ejecución sellado. `local-sync`
devuelve el plan preparado para su revisión. Un proceso independiente reclama el directorio
de compilación temporal. Mantén el mismo `OMNITRON_DEV_CACHE` al inspeccionar la limpieza.

Ejecuta `pnpm exec xec update local-cleanup --status` para ver cada espacio de trabajo
registrado, su último intento de eliminación y cualquier error. Tras una interrupción, ejecuta
`pnpm exec xec update local-cleanup` para reanudar. El worker comprueba la identidad
del directorio y el bloqueo de compilación antes de la eliminación. El entorno de ejecución instalado y el comprobante
de actualización permanecen disponibles durante toda la limpieza.

La preparación es de solo lectura con respecto al trabajo en ejecución. Su plan nombra los
intentos de copia de seguridad exactos de propiedad local que puede cancelar al aplicar la actualización. Las restauraciones,
los resultados desconocidos y las operaciones sin propiedad local confirmada siguen bloqueando
la admisión; nunca se tratan como una cancelación exitosa.

El estado de salud de la aplicación preparada sigue siendo el mínimo de aceptación durante la
verificación final. En `apply`, un estado de salud peor se rechaza antes de la admisión o de cambios
en los procesos; el plan revisado no se reemplaza por una línea base más débil. La mejora
por sí sola conserva el digest. Otros cambios, incluidos la generación de aplicaciones,
la configuración, los roles y la infraestructura, siguen requiriendo las comprobaciones existentes.
Esto no hace que una rotación de workers sea compatible con un plan anterior. Consulta
[los límites de implementación y activación](./backend-handoff.md#choose-the-update-mechanism).

La instantánea privada de reinicio conserva su digest de integridad completo. La comparación de su
intención de reinicio excluye únicamente las marcas de tiempo `loadedAt` del proyecto, de modo que recargar definiciones
idénticas no invalida un plan. La configuración, el orden de lanzamiento, el entorno,
las selecciones de versión y las identidades de propietario/inventario permanecen vinculados.

La aceptación final observa los roles, las aplicaciones, el estado de salud, los observadores de origen, las
definiciones de lanzamiento retenidas, Console y los contenedores nativos bajo un plazo límite único de 15 minutos.
Una observación de inicio o preparación explícitamente pendiente puede estabilizarse dentro de ese
margen. Una intención modificada o una propiedad externa se rechaza de inmediato. Una lectura perdida o
una observación expirada registra `recovery-required` sin retirar automáticamente un
candidato posiblemente saludable. Inspecciona el comprobante y reconcilia el estado de servicio
completo, o solicita la recuperación; ninguna de las dos operaciones repite un inicio incierto.

Una CLI compilada con `af43c7e3` informa el margen expirado en `details.timeoutMs`.
Cuando un subsistema proporcionó una observación pendiente, `details.lastObservation`
identifica su etapa, motivo y cualquier PID reportado. El mismo motivo aparece en
`receipt.error` al inspeccionar la actualización sin conexión. Una observación `console`
puede identificar una publicación pendiente de Console. Una observación `applications` puede
nombrar la aplicación que espera una nueva generación de proceso.

La aplicación del digest revisado registra primero `draining`. En las compilaciones que contienen
`d52ccdde`, un plan con `consolePublication` asigna el nuevo contenedor nginx
mientras la instancia actual de Console y las aplicaciones están en servicio. Su ID nativo, puerto,
configuración y compilación montada deben coincidir con el plan. El comprobante registra cuándo
comenzó y finalizó la asignación en `consoleAllocation.target`. Una vez que la versión anterior de
Console libera su dirección, el controlador inicia ese mismo contenedor y lee
su marca de compilación a través de HTTP. Una respuesta perdida de Docker se reconcilia con el ID registrado.

En una instancia de macOS que ejecuta `d52ccdde`, launchd puede terminar de detener el servicio
mientras su contenedor nginx original sigue siendo propietario del nombre y el puerto de Console. En
ese caso, la actualización informa `The canonical Console belongs to another
allocation` y retiene el inicio de las aplicaciones. El mismo error puede bloquear la recuperación
en esta compilación. Inspecciona el ID original en `plan.consolePublication.containerId`,
el comprobante de asignación y la compilación servida a través de HTTP antes de programar
una recuperación asistida por el operador. Conserva el contenedor existente y su configuración
hasta que se haya establecido la identidad en servicio.

El coordinador compilado con `d1068168` verifica qué contenedor posee el
nombre público después del apagado supervisado. Libera al predecesor revisado
por su ID completo de Docker antes de iniciar el controlador seleccionado. Si Docker pierde
la respuesta, la recuperación observa ese ID usando el mismo comprobante de retiro. Un
contenedor distinto en el nombre público bloquea la operación. Volver a comprobar una asignación
lista conserva la hora en que estuvo lista por primera vez.

En la admisión, el controlador pausa las nuevas copias de seguridad y puede cancelar los intentos
inacabados listados en el plan. Un intento que ya finalizó se observa sin
volver a reproducirlo. Luego, el controlador
requiere un certificado de recuperación reciente y una intención de reinicio sin cambios
antes de detener cualquier proceso. Un nuevo intento de copia de seguridad o una revisión activa modificada
requiere una nueva revisión. El controlador en servicio anuncia
`runtimeRestartAdmissionProtocol: 1` para este contrato de admisión.

La pausa sobrevive al reemplazo del backend: el nuevo controlador lee el mismo comprobante nativo
de actualización antes de restaurar las programaciones y admitir efectos de copia de seguridad. Las programaciones
guardadas se reanudan después de persistir `accepted`, `rolled-back` o `aborted`, incluso
si se perdió la respuesta de la CLI. Mientras está retenida, un único observador delimitado vuelve a comprobar el
comprobante después de un segundo. Nunca borra reclamaciones de copia de seguridad desconocidas ni reescribe las
programaciones del operador. `omnitron backup schedules` informa de la pausa; su campo JSON
`admission` incluye el digest/fase de la actualización o un motivo `unconfirmed` si
la evidencia falta o no es válida.

Si la admisión falla antes del apagado, la actualización libera su propia pausa y registra
`aborted`; las aplicaciones continúan sin un reinicio de reversión. Una confirmación de liberación
perdida deja `draining` en el comprobante. Recuperar esa fase únicamente
libera la admisión del mismo plan, sin detener ni restaurar aplicaciones.
`omnitron backend status` sigue informando toda la actividad y los bloqueadores de recuperación.

El backend de reversión también debe admitir el arranque de stacks revisado, a menos que cada stack
tenga ya la revisión exacta guardada de preservación de infraestructura. Instalar un nuevo
candidato no añade esta capacidad al entorno de ejecución anterior. Para una instalación más antigua,
comprueba primero una transición exclusiva de backend con
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`.
Una vez revisada y activada esa transición, vuelve a preparar `local-sync`.
El paso exclusivo de backend conserva el propietario y las aplicaciones; el plan local
posterior cubre su reinicio y conserva el backend actualizado para la reversión del propietario.
Consulta [traspaso de backend](./backend-handoff.md) para ver su alcance y contrato de recuperación.

Los verificadores programáticos importan `verifyRuntimeArtifact` o `inspectRuntimeArtifact`
desde `@omnitron-dev/omnitron/runtime-artifact`. Esta última devuelve una comprobación
`assertUnchanged()` para una instantánea verificada del sistema de archivos. Una instantánea modificada
invalida la prueba; no es una autorización duradera para ejecutar o activar.

## Rastrear un despliegue {#trace-a-deployment}

Abre **Projects → Deployments** y selecciona el stack de destino. Haz coincidir el ID de lanzamiento y el destinatario con la operación que estás siguiendo. Una transferencia completada solo confirma la entrega. Compruebe el inicio y el estado de salud de cada generación antes de cerrar la ventana.

| Etapa | Comando y evidencia |
| --- | --- |
| Compilación | `omnitron release plan-build <project> <stack>` escribe una definición de Pipeline para el emisor elegido y los commits fijados del proyecto y del framework. Revisa su archivo de salida antes de guardarlo. |
| Inspección | `omnitron pipeline show <id>` lee una definición guardada, incluidos los valores de entorno. Mantén la salida en privado. Usa `omnitron pipeline status <runId>` para una ejecución. |
| Verificar la copia de recuperación | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` verifica la copia detenida de PostgreSQL y MinIO en los nodos registrados. |
| Ensayar una migración | `omnitron stack prepare-rehearsal <project> <stack> <release>` usa la ejecución de verificación física. Luego, `omnitron stack rehearse-migrations <project> <stack> <release>` ejecuta el registro de aplicaciones revisado sobre esa copia privada. |
| Probar un retorno tras escrituras | `omnitron stack plan-recovery <project> <stack> <release>` genera una definición vinculada al lanzamiento de retorno, al commit de sonda y al nodo de QA. Su paso de QA ejecuta `omnitron pipeline qualify-recovery` con el verificador y la entrada fijados. |
| Comprobar admisión | `omnitron stack check-release <project> <stack> <release>` informa si el destino acepta este lanzamiento. Revisa sus bloqueos antes de detener nada. |

### Recuperar una respuesta perdida {#recover-a-lost-reply}

Primero inspecciona la ejecución original con `omnitron pipeline reconcile <runId>`. La reconciliación lee los recibos. Una respuesta faltante por sí sola no puede indicarte si el destinatario ya actuó.

- Para un lanzamiento seleccionado, **confirma las generaciones en ejecución** con `omnitron stack confirm-start <project> <stack>`. Proporciona el `--release` original, el resumen `--manifest` y `--node-id`. Esto comprueba las aplicaciones en ejecución sin iniciar otra copia.
- Para una detención completa, **confirma la operación original** con `omnitron stack confirm-stop <project> <stack>`. Haz coincidir `--operation`, `--source-node` y `--source-host` con la detención revisada.
- Para una actualización local interrumpida, `omnitron runtime update resume-apps <digest> <project> <stack>` previsualiza las aplicaciones omitidas tras el fallo de un requisito previo. Verifica la lista propuesta antes de proporcionar `--review`.

### Inspeccionar una instalación interrumpida {#inspect-an-interrupted-installation}

Para una etapa pasiva interrumpida, usa `omnitron fleet rollout inspect-stage-fence <node>` con un inspector cualificado. El comando correspondiente de administrador de Linux es `omnitron service inspect-stage-fence`. Conserva la observación y verifica la evidencia del host y del reinicio antes de usar `omnitron fleet rollout recover-stage-fence` o su homólogo local `omnitron service recover-stage-fence`.

`omnitron service recover-installation` revisa un instalador inactivo y su concesión (`lease`). Retira únicamente la concesión revisada en la instancia inscrita. El paso interno `omnitron fleet retain-bundles` pertenece al flujo de trabajo gestionado. Conserva su recibo junto con la ejecución.

## Ciclo de vida del daemon {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Inicia el daemon en segundo plano. Detecta automáticamente `omnitron.config.ts` en el directorio de trabajo actual o en cualquier directorio superior.

| Opción                       | Efecto                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------- |
| `-c, --config <path>`        | Ruta explícita a `omnitron.config.ts`                                                     |
| `-p, --project <name>`       | Nombre inicial del proyecto (por defecto: detección automática desde el CWD)              |
| `-f, --foreground`           | Ejecuta el daemon adjunto a la terminal o al supervisor                                   |
| `--no-infra`                 | Omite el aprovisionamiento de infraestructura Docker                                      |
| `--no-watch`                 | Desactiva la observación de archivos en todo el daemon                                    |
| `--master`                   | Primera ejecución: configura como maestro en un clúster                                   |
| `--slave [host:port]`        | Primera ejecución: configura como esclavo; dirección del maestro opcional                 |
| `--webapp` / `--no-webapp`   | Alterna el inicio automático de la interfaz de la consola                                 |

El inicio en primer plano devuelve el control al ciclo de vida del daemon, no al manejador de salida de la CLI. El proceso continúa sirviendo RPC después de la inicialización; Titan gestiona su apagado. Si el daemon ya está en ejecución, otro `up --foreground` informa ese estado y retorna sin iniciar un segundo controlador.

### `omnitron down` {#omnitron-down}

Detiene el daemon — detiene ordenadamente cada proyecto, stack y contenedor de infraestructura.

### `omnitron release preflight` {#omnitron-release-preflight}

Inspecciona la disponibilidad de herramientas, la capacidad configurada del compilador, los trabajos activos y en cola, y el soporte para la publicación en almacén compartido. Usa `--json` en un pipeline.

### `omnitron release builds` {#omnitron-release-builds}

Lista los trabajos del controlador, opcionalmente restringidos a un proyecto. Usa `--json` en un agente o cliente de CI.

### `omnitron release job` {#omnitron-release-job}

Lee un único trabajo por ID. Usa `--follow` para observar las fases hasta que se estabilice.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Cancela el trabajo especificado en cola o en ejecución. Otros proyectos conservan sus espacios.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Comprueba la admisión para un proyecto, stack e ID de lanzamiento especificados. Esto utiliza el mismo método de solo lectura que el diálogo de despliegue de la Console. El código de salida es distinto de cero si se rechaza.

### `omnitron ping` {#omnitron-ping}

Sondea si el daemon está activo. Código de salida `0` = activo, distinto de cero = inactivo.

### `omnitron kill` {#omnitron-kill}

Fuerza la terminación del proceso del daemon. Úsalo solo cuando `down` no responda.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Registra los procesos de la plataforma en el sistema operativo. En modo residente, el propietario mantiene las aplicaciones en ejecución mientras el guardián independiente supervisa el backend. En modo acoplado, el daemon también es propietario de los procesos de la aplicación, por lo que su fallo puede interrumpirlos. La supervisión del sistema operativo y la supervisión de aplicaciones tienen responsabilidades separadas.

| Comando | Efecto |
| ------- | ------ |
| `omnitron service install` | Registra la supervisión del sistema operativo; el modo residente requiere que el backend y el propietario estén detenidos |
| `omnitron service install --prepare` | Prepara definiciones de servicio independientes para el propietario y el backend sin detener procesos |
| `omnitron service install --prepare --owner-runtime <sha256>` | Prepara una versión instalada del propietario por separado del guardián/backend seleccionado |
| `omnitron service publish-system-plan <previous-record> <target-record>` | La cuenta de servicio dedicada de Linux publica su registro de supervisión verificado y conserva el predecesor. |
| `omnitron service system-pair <action>` | El administrador del host revisa, instala o inicia el par de systemd dedicado. La instalación y el inicio requieren la revisión exacta. |
| `omnitron service uninstall` | Detiene el daemon supervisado y elimina el servicio |
| `omnitron service status` | Indica si el sistema operativo está supervisando y qué informa |

La preparación asigna de forma predeterminada ambos roles al runtime sellado seleccionado. `--owner-runtime` selecciona otro propietario ya instalado y verificado mediante su SHA-256 completo. Su ejecutable nativo y sus capacidades declaradas deben satisfacer al backend seleccionado. Instala con el mismo hash del propietario, el hash del backend seleccionado y el alcance del servicio después del apagado revisado. Repite `service install --prepare` mientras está detenido para revisar distintos roles instalados. El plan guardado debe seguir perteneciendo a la misma instancia, directorio de ejecución, alcance y servicios nativos; su entorno privado validado se conserva exactamente, incluidos los secretos ausentes del shell actual. Los registros guardados inválidos rechazan la preparación. La instalación mantiene una coincidencia estricta de roles bajo el bloqueo de operación del runtime y requiere procesos detenidos y servicios nativos inactivos; la ausencia de un PID por sí sola no es suficiente. No detiene servicios, no elige un respaldo ni actualiza automáticamente las capacidades de un propietario antiguo. Las actualizaciones exclusivas del backend usan `backend upgrade` y conservan el propietario actual.

| Plataforma | Qué se escribe |
| ---------- | -------------- |
| macOS | LaunchAgent en `~/Library/LaunchAgents/dev.omnitron.daemon.plist` |
| Linux | Unidad de usuario de systemd en `~/.config/systemd/user/omnitron-daemon.service` |

**Los reinicios son solo ante fallos**, por lo que `up` y `down` conservan su significado original. Un `omnitron down` ordenado sale con código 0 y permanece detenido; un fallo o un `SIGKILL` sale de forma anómala y se reinicia automáticamente (`KeepAlive={SuccessfulExit:false}` en launchd, `Restart=on-failure` en systemd). Instalar el servicio no te quita `down`.

En modo acoplado, el supervisor ejecuta el mismo `daemon-entry.js` que bifurca `omnitron up` — una única ruta de código del daemon con dos lanzadores — y ese punto de entrada mantiene una guarda de PID de instancia única, por lo que ambos nunca pueden enlazarse simultáneamente.

## SDK de desarrollo {#development-sdk}

A partir de Omnitron 0.4.9, iniciar o reiniciar una aplicación desde su código fuente actualiza sus contextos de esbuild existentes antes del lanzamiento. Una instalación de paquete reparada se vuelve a resolver incluso cuando los archivos fuente de la aplicación no han cambiado. La CLI y RPC solo informan éxito para las aplicaciones confirmadas en línea; inspecciona un lanzamiento fallido o en curso antes de reintentarlo.

| Comando | Resultado |
| --- | --- |
| `omnitron sdk init` | Prepara el hook de pnpm y el archivo de bloqueo de distribución del espacio de trabajo del consumidor |
| `omnitron sdk dev [checkout]` | Selecciona un SDK local y lo observa; `--stack <name>` habilita la actualización de las aplicaciones locales observadas |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | Compila el SDK, inicia un árbol de trabajo local detenido en una infraestructura revisada y continúa observando. Añade `--no-watch` para una sola ejecución. |
| `omnitron sdk status [--stack <name>]` | Verifica las importaciones y muestra el origen activo. Para un stack, compara sus salidas del SDK y las generaciones actuales del propietario con los recibos de actualización registrados. Admite el parámetro global `--json`. |
| `omnitron sdk prepare [checkout] --check` | Comprueba si la siguiente selección de desarrollo necesita una instantánea de recuperación. Omite `--check` para conservarla mientras los consumidores están sirviendo. |
| `omnitron sdk reconcile --stack <name> --check` | Inspecciona un lanzamiento del SDK registrado frente al propietario. Omite `--check` para confirmar un lanzamiento reconocido. |
| `omnitron sdk adopt --stack <name> --check` | Con los consumidores detenidos, revisa los archivos actuales. `--review <digest>` acepta el estado revisado y mantiene en el historial el intento incierto anterior. |
| `omnitron sdk registry` | Restaura la instalación congelada del registro |
| `omnitron sdk vendored` | Restaura los archivos del SDK incluidos en el repositorio y verifica la integridad de su archivo de bloqueo, los archivos instalados y los paquetes transitivos |
| `omnitron sdk recover [--stack <name>]` | Restaura los bytes del SDK conservados y los enlaces de dependencias sin recompilar ni instalar |

Cada comando acepta `--project-dir <path>`. La selección del desarrollador es local a la máquina.
El observador se ejecuta en primer plano dentro de `sdk dev`; guardar la selección no
crea un observador en segundo plano. Mantén ese comando en ejecución o reanúdalo después de salir.

`recover` requiere una transición conservada con propiedad de archivos verificada y aplicaciones
de origen detenidas. Con `--stack`, también comprueba el stack local indicado. Rechaza
sobrescribir ediciones no relacionadas o salidas cuya propiedad no se haya registrado
antes de una compilación o instalación interrumpida. La recuperación restaura bytes y enlaces;
no reinicia aplicaciones ni certifica su disponibilidad. Inspecciona `sdk status`
y el estado revisado del stack antes de reanudar el trabajo.

A partir de Omnitron 0.4.9, `sdk status` también verifica las entradas actuales de
compilación de Turbo, el productor nativo de Node y los resúmenes de salida. Informa una compilación actualizada únicamente
cuando coinciden con el punto de control de compilación guardado. Las fuentes o dependencias modificadas, una
compilación incompleta o un punto de control anterior requieren `sdk dev` para recompilar; la inspección
nunca instala, compila ni reinicia aplicaciones.

La observación del SDK utiliza Xec Loader para observar el sistema de archivos. A partir de Omnitron 0.4.9, los directorios observados y los archivos compartidos siguen el grafo de tareas de Turbo; las entradas de Turbo deciden si un cambio requiere una compilación. Declara las entradas de compilación en Turbo, incluidos los generadores y la configuración compartida. Las raíces de observación no compatibles o sin límites producen un error explícito. Se detectan los guardados atómicos, los cambios se fusionan y las ediciones realizadas durante una compilación se procesan después. La salida generada y las dependencias instaladas no provocan un bucle de recompilación. La cancelación cierra los observadores y espera a que la compilación activa finalice.
Consulta [desarrollo local del SDK y despliegues desde registro](./releases.md#local-sdk-development-and-registry-deployments).

## Gestión de proyectos {#project-management}

Un *proyecto* es un repositorio con múltiples stacks con nombre. Registra el repositorio
una sola vez; las configuraciones en subdirectorios aportan stacks a ese propietario. Consulta
[proyectos y stacks](./projects.md) para ver la composición y la consolidación segura.

| Comando | Efecto |
| ------- | ------ |
| `omnitron project add <name> <path>` | Registra un repositorio una sola vez |
| `omnitron project configuration list <project>` | Lista las fuentes de configuración pertenecientes al proyecto |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Importa cada stack de origen; la opción `--registration` preserva un espacio de nombres anterior |
| `omnitron project configuration detach <project> <name>` | Restaura una fuente importada como un registro independiente sin reiniciar las aplicaciones |
| `omnitron project topology` (proyecto opcional, `--stack <name>`) | Dependencias configuradas y advertencias de cobertura; admite el parámetro global `--json` |
| `omnitron project list` (alias `proj list`) | Lista los proyectos registrados |
| `omnitron project remove <name>` | Anula el registro (no elimina archivos) |
| `omnitron project scan` | Escanea los arranques de las aplicaciones e informa de sus requisitos de infraestructura |

Alias: `omnitron proj` funciona igual que `omnitron project`.

## Gestión de stacks {#stack-management}

Un *stack* es un entorno con nombre dentro de un proyecto (valores
típicos: `dev`, `staging`, `prod`). Los stacks acotan los despliegues y la
infraestructura a un subconjunto de las aplicaciones del proyecto.

| Comando | Efecto |
| ------- | ------ |
| `omnitron stack list [-p project]` (alias `stacks list`) | Todos los stacks de todos los proyectos (filtra con `-p, --project`) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Crea un nuevo stack (`-t, --type local\|remote\|cluster`, predeterminado `local`; `-a, --apps` nombres separados por comas o `all`, predeterminado `all`) |
| `omnitron stack delete <project> <stack>` | Elimina un stack |
| `omnitron stack status <project> <stack>` | Estado por aplicación dentro del stack |
| `omnitron stack progress <project> [stack]` | Última observación de transferencia remota por stack, nodo y aplicación, incluido su ID de operación y cualquier ID de lanzamiento |
| `omnitron stack diagnose <project> <stack>` | Comprobaciones de requisitos previos de solo lectura y cambios planificados antes del inicio |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | Vista previa o confirmación de administrador de [observaciones de contenedores preservadas](#revalidate-local). Deja las aplicaciones detenidas o en ejecución tal como se encontraron. |
| `omnitron stack prepare-release <project> <stack> <release>` | Obtiene un lanzamiento faltante desde el almacén configurado, verifica la admisión del destino y prepara los archivos en un stack local |
| `omnitron stack start <project> <stack> [--release <id>]` | Inicia el stack. Un lanzamiento explícito se convierte en la selección local duradera. Los inicios posteriores lo reutilizan. |
| `omnitron stack start <project> <stack> --working-tree` | Inicia un stack local detenido desde su origen registrado y limpia su selección de lanzamiento. Los stacks exclusivos de lanzamiento rechazan esta opción. |
| `omnitron stack resume <project> <stack>` | Reanuda el lanzamiento conservado en los nodos de una detención confirmada del clúster. Los resultados parciales y no confirmados finalizan con código distinto de cero. Inspecciona cada nodo en la salida `--json`. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Inspecciona cada destino con `--dry-run`. El comportamiento predeterminado detiene las aplicaciones y los contenedores, conservando los volúmenes. Añade `--keep-infrastructure` para detener las aplicaciones preservando los contenedores y la propiedad. Usa el mismo modo y resumen para la ejecución. |
| `omnitron stack runtime <project> <stack>` | Muestra los detalles de tiempo de ejecución (contenedores, puertos) |

Una detención de mantenimiento solo de aplicaciones también desactiva la reanudación automática de aplicaciones
y preserva el lanzamiento seleccionado. Un reinicio del backend o del propietario no lo vuelve a iniciar;
usa un `stack start` explícito. Ambos modos de detención comparten los mismos permisos,
revisión, barrera de ejecución y recibos por nodo. Un nodo remoto heredado que no pueda
confirmar la retención bloquea la preparación en lugar de recibir una alternativa destructiva.
Consulta [detenciones confirmadas de stacks](./projects.md#confirmed-stack-stops).

### Después de un reinicio local de Docker {#revalidate-local}

Si los mismos contenedores vuelven a estar saludables pero su generación observada
cambió, un administrador puede revisar la evidencia en el backend en ejecución.
Esto requiere un stack local registrado que sea propietario de su infraestructura, una
asignación conservada y una aprobación existente de inicio con preservación.

```bash
omnitron --json stack revalidate sample dev
```

Compara el proyecto, el stack, los ID de contenedor y los cambios en la vista previa.
Inspecciona `data.launch` antes de decidir si confirmas.

| ¿Qué cambió? | `data.launch` | Efecto de la confirmación |
| --- | --- | --- |
| La aprobación sigue coincidiendo | `unchanged` | La aprobación de lanzamiento guardada sigue vigente. |
| Solo difiere la observación nativa | `renew` | Omnitron renueva la aprobación utilizando esa observación. |
| El lanzamiento anterior no puede reproducirse a partir de la nueva evidencia | `separate-review-required` | La supervisión recibe la nueva observación. El lanzamiento guardado permanece sin cambios. |

Si el inicio necesita su propia revisión, inspecciónalo con
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Para confirmar, pasa el `data.digest` exacto a
`omnitron stack revalidate sample dev --review <digest>`. Esto vuelve a inspeccionar los
contenedores. Un contenedor de reemplazo o un cambio en el propietario, la configuración
o el enlace de entrada bloquea la confirmación. Ninguno de los dos pasos inicia aplicaciones,
aprovisiona contenedores, selecciona un lanzamiento ni ejecuta migraciones.

### Reinicio con infraestructura preservada {#restart-with-preserved-infrastructure}

Para un lanzamiento conservado, inspecciona el inicio con preservación antes de la ejecución:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Después de la detención revisada, usa el resumen devuelto para ese inicio exacto:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

El inicio con preservación vuelve a comprobar la admisión del lanzamiento y la evidencia de infraestructura nativa.
Omite el aprovisionamiento, la configuración, las migraciones, las cargas estáticas y el aprovisionamiento del
entorno; cualquier discrepancia rechaza el inicio. Un cambio en el tiempo de ejecución o en la ruta instalada
puede invalidar el resumen anterior, lo que requiere una nueva revisión.

`stack stop --keep-infrastructure` selecciona de forma duradera la política de preservación. Un inicio
normal o un inicio automático no pueden reemplazarla silenciosamente por una reconciliación. El parámetro explícito
`--infrastructure reconcile` es una operación de aprovisionamiento, configuración y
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
o la solicitud falló. Una comprobación exitosa de requisitos previos no certifica las migraciones de base de datos
ni el inicio de la aplicación. No se realiza ningún aprovisionamiento ni migración.

Las comprobaciones locales de Docker incluyen la propiedad declarada de los contenedores, cambios de especificación,
estado de salud, disponibilidad de imágenes y volúmenes con nombre, montajes bind y conflictos de puertos del host.
Las comprobaciones de hosts de destino remotos permanecen explícitamente incompletas; `infra inspect` y
`node check` proporcionan evidencia complementaria. La configuración del proyecto es la configuración cargada
por el demonio; recárgala después de editar los archivos de configuración del proyecto.

### Mover un stack detenido a un nodo revisado {#move-a-stopped-stack}

| Comando | Qué establece |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Captura declaraciones de despliegue portables en la máquina de compilación cualificada. |
| `omnitron stack review-host-bindings <project> <stack>` | Lee la configuración pública del host y los resúmenes de unidad para el lanzamiento y el destinatario. |
| `omnitron host-config attest <profile>` y `omnitron host-config receive <ticket>` | Atestigua una configuración privada instalada y autoriza una instalación pasiva de corta duración en el destinatario Linux. |
| `omnitron stack install-host-configs <project> <stack>` | Instala las configuraciones de host revisadas usando el ticket del destinatario. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Comprueba las subdirecciones emitidas de la red principal de Monero frente a una billetera usando huellas digitales con sal leídas desde la entrada estándar. |
| `omnitron stack select-placement <project> <stack>` | Revisa el lanzamiento y el destinatario de un stack detenido. Pasar el resumen devuelto a `--review` registra esa ubicación. |

Una decisión de ubicación identifica el destino. Verifica el estado de salud en tiempo de ejecución y los datos de la aplicación después del lanzamiento. [Ciclo de vida de los lanzamientos](./releases.md)

## Ciclo de vida de las aplicaciones {#app-lifecycle}

`omnitron watch` controla la observación del código fuente de una aplicación. Usa `omnitron watch status <app>` para inspeccionar su registro, `omnitron watch suspend <app>` para pausarlo mientras el proceso se ejecuta y `omnitron watch resume <app> <receipt>` para restaurar ese registro ante cambios futuros.

Estos comandos aceptan un argumento `[app]`. Sin una aplicación especificada, operan sobre **todas** las aplicaciones gestionadas.

`start`, `stop` y `restart` usan salida de texto en 0.4.9. Rechazan `--json` y `OMNITRON_OUTPUT=json` antes de iniciar una acción. Usa `omnitron list --json` para obtener una observación estructurada del estado resultante de la aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron start [app]` | Inicia una aplicación con nombre a través del daemon en ejecución. Un inicio a nivel de toda la flota también puede iniciar un daemon detenido. |
| `omnitron stop [app] [-f]` | Detiene las aplicaciones seleccionadas. Pasa `--force` para solicitar una detención forzada. |
| `omnitron restart [app]` | Detener + iniciar |
| `omnitron reload [app]` | Recarga una aplicación supervisada con nombre un proceso hijo a la vez. Las aplicaciones clásicas se reinician. El comando masivo actual invoca un reinicio completo. |

Usa un nombre completo de aplicación como `omnitron start project/test/api` o `omnitron stop project/test/api` para limitar la solicitud a un grupo de procesos. Una aplicación existente utiliza su definición de lanzamiento registrada, incluso después de recargar el proyecto. Un nombre corto compartido por dos stacks requiere que el operador seleccione el nombre completo. Cuando falta un identificador registrado, start y restart aceptan una declaración de su proyecto y stack correspondientes. Si un inicio con nombre no puede comunicarse con el daemon, finaliza con un error. Iniciar el daemon con `omnitron up` también puede iniciar sus stacks configurados. Usa `omnitron stop all` para dirigirte a todas las aplicaciones gestionadas. Estas operaciones requieren un daemon que responda. Start y stop informan un fallo de conexión con un código de salida distinto de cero. En 0.4.9, restart puede devolver el código de salida 0 después de informar que el daemon no está disponible; confirma el estado observado de la aplicación en lugar de confiar únicamente en ese código de salida. Si la conexión se interrumpe después de enviar la solicitud, inspecciona `omnitron list` antes de reintentar. Usa `omnitron down` para un apagado explícito del daemon.

Un `stop` con nombre controla el grupo de procesos actual; **no** persiste una exclusión de aplicación en un stack habilitado. Un inicio posterior del stack o una recuperación tras el arranque puede volver a iniciar esa aplicación. No utilices un recibo de detención exitoso como promesa de que un puerto o una identidad de carga de trabajo permanecerán disponibles para un reemplazo. `stack stop` registra una intención duradera para **todo el stack**; no sustituye la exclusión de una aplicación mientras sus hermanas permanecen activas. El [contrato de propietario con ámbito](./backend-handoff.md#owner-compatibility) proporciona la barrera de más bajo nivel, pero el ciclo de vida público por aplicación aún no expone esa garantía.

## Información {#information}

| Comando | Efecto |
| ------- | ------ |
| `omnitron list` (alias `ls`) | Una fila por aplicación, luego una por proceso de la topología |
| `omnitron status` | Resumen general del daemon (aplicaciones, tiempo de actividad, líder, infraestructura) |
| `omnitron config [--json]` | Imprime la configuración resuelta del ecosistema |
| `omnitron init [--force]` | Escribe una plantilla inicial en el directorio actual. Sobrescribir una configuración existente requiere confirmación o `--force` explícito. |
| `omnitron init --existing --check` | Previsualiza las declaraciones de framework y la configuración para un paquete o espacio de trabajo existente. |
| `omnitron init --existing` | Escribe una configuración vacía de aplicación y stack para su registro. |

Cancelar la solicitud de sobrescritura con Ctrl+C conserva la configuración existente y finaliza con estado `130`. El reemplazo no interactivo requiere `--force`. A partir de Omnitron 0.4.15, `--automation`, `--database` y `--service` seleccionan capacidades independientes para una nueva [plantilla de proyecto](./projects.md#choose-a-project). Para espacios de trabajo existentes, sigue la [guía paso a paso de registro](./projects.md#bring-an-existing-project).

**Lectura de las filas hijas de `omnitron list`.** Cada fila con sangría es una entrada de la topología de procesos de la aplicación, y dos de sus columnas expresan algo que un solo número no puede.

Una entrada de pool —aquella que declara `instances > 1`— ejecuta varios procesos y la fila imprime uno de sus PID, por lo que también imprime su recuento de workers activos: `transform (worker) ×2`. Cuando ese recuento se ha desviado de lo que declara la topología, se muestra como `×1/2` en amarillo; `doctor` informa la misma desviación como un hallazgo.

`RST` muestra `-`, no `0`, cuando nada cuenta los reinicios de esa fila. El supervisor mantiene un recuento de reinicios por hijo, y un pool no es un hijo del supervisor, por lo que para una fila de pool la respuesta honesta es que no se realiza seguimiento. `0` haría que «nunca reiniciado» y «sin conteo» parecieran idénticos.

`UPTIME` es el tiempo de actividad del proceso cuyo PID imprime la fila, no el de la aplicación. Un hijo que se reinició hace una hora bajo una aplicación que lleva activa una semana muestra una hora.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

El comando utiliza los mismos recolectores acotados que **System** en Console. Se consulta un nodo con nombre a través de la malla autenticada. El JSON incluye el destino, los tiempos de recolección, la completitud y la instantánea completa. Inspecciona `snapshot.unanswered` para ver fallos por recolector. El código de salida 1 indica una lectura no disponible, obsoleta o parcial, o un reloj del host demasiado adelantado. El JSON sigue conteniendo cada medición exitosa.

Un inicio de stack también expone su resultado en JSON. `outcome: "confirmed"` requiere un stack en ejecución, todas las aplicaciones informadas en línea y ninguna infraestructura ni nodo faltante. Una respuesta parcial incluye los recursos afectados y establece el código de salida 1. Un tiempo de espera agotado en el transporte deja el resultado sin confirmar. Inspecciona el stack y el historial de despliegues antes de repetir la solicitud.

## Monitoreo {#monitoring}

El modo residente utiliza servicios independientes de propietario y guardián del backend. Consulta [reemplazo del backend](./backend-handoff.md#independent-os-supervision) para conocer la preparación, la recuperación ante fallos, el ámbito del sistema y los límites de fallo del propietario.

### `omnitron logs [app]` {#omnitron-logs-app}

Muestra las últimas entradas de los registros. Omite `[app]` para leer el registro propio del daemon.

| Opción | Efecto |
| ------ | ------ |
| `-f, --follow` | Transmite nuevas entradas en tiempo real |
| `-n, --lines <N>` | Muestra las últimas N entradas (por defecto `50`) |
| `-l, --level <lvl>` | Una severidad mínima para `trace`, `debug`, `info`, `warn`, `error` o `fatal`. Usa `unknown` o un nivel definido por la aplicación para una coincidencia exacta. |
| `-g, --grep <pattern>` | Filtra por expresión regular del mensaje |
| `--file` | Lee desde archivos de registro (respaldo automático cuando el daemon está desconectado) |
| `--node <name-or-id>` | Lee registros replicados de un nodo remoto registrado; nunca recurre a archivos locales |

Usa el identificador completo de la aplicación para diagnósticos en producción:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` resuelve un nombre de nodo o un prefijo de ID único a través del registro y utiliza el mismo contrato `OmnitronLogs.streamLogs` que Console. `--node` y `--file` son mutuamente excluyentes. Omite `--node` para la máquina local. La salida JSON registra el origen y el nodo; un resultado vacío no garantiza que no se haya producido ninguna solicitud.

### `omnitron monit` {#omnitron-monit}

Panel TUI en vivo: aplicación de terminal que muestra el uso de CPU / RSS / recuento de reinicios por proceso en tiempo real. Sal con `q`.

### `omnitron health [app]` {#omnitron-health-app}

Informe de salud compuesto a partir de los indicadores de `titan-health`.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Instantánea de los contadores actuales de CPU / memoria / latencia / RPC.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Comprueba la salud informada por la aplicación, la preparación declarada y la disponibilidad HTTP/TCP. Un proceso activo o un HTTP 200 no puede invalidar una comprobación de aplicación fallida. Sin un nombre de aplicación, incluye cada aplicación local y la infraestructura de stack declarada.

Usa `omnitron --json health-check [app]` para obtener el mismo informe estructurado. Tanto el modo legible por humanos como el modo JSON finalizan con estado 1 cuando alguna comprobación está degradada o no es saludable; la salida JSON conserva las comprobaciones individuales y sus motivos.

### `omnitron discover` {#omnitron-discover}

Escanea Docker + SSH en hosts conocidos en busca de procesos gestionados por Omnitron que aún no estén en el registro. Útil al migrar una flota existente.

## Escalado {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Redimensiona un pool de procesos declarado en una aplicación bootstrap en ejecución. El nombre del proceso es obligatorio; las aplicaciones clásicas y los procesos singleton no se pueden redimensionar. El recuento debe ser un entero positivo seguro. Un pool fijo acepta desde 1 hasta su `maxInstances` configurado (el tamaño declarado cuando no se configura ningún máximo). Un pool automático conserva su tamaño inicial declarado como mínimo y utiliza su máximo configurado, o cuatro veces su tamaño inicial cuando se omite.

Esto cambia la membresía en tiempo de ejecución hasta el reinicio. No reescribe la configuración de la aplicación; el reinicio restaura el tamaño declarado y el escalado automático permanece activo. El resultado informa el recuento observado del pool seleccionado. Para agentes, `omnitron --json scale <app> <count> --process <name>` devuelve la solicitud, la observación y `lifetime: "until-restart"`. Si una solicitud enviada agota el tiempo de espera o su resultado es desconocido, inspecciona ese pool antes de reintentar.

El propietario debe anunciar `processPoolResize@1`. Un propietario anterior rechaza la solicitud sin modificar la aplicación. Actualizar únicamente el backend no añade esta capacidad a un propietario en ejecución.

## Diagnósticos {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Un recorrido completo por toda la instalación, que informa los problemas junto con la
evidencia que los identifica y el comando que los corrige.

Lee la base de datos directamente en lugar de hacerlo a través del daemon,
porque un daemon cuyo esquema ha desaparecido sigue respondiendo perfectamente
a las llamadas RPC.

**Qué examina.** El `id` de cada hallazgo comienza con el área de la que
proviene, por lo que esta tabla es la misma lista que utiliza la salida:

| Área | Qué examina |
| ---- | ----------- |
| `daemon` | Si responde, qué tan rápido, si se reinició recientemente y si está agregando métricas |
| `app` | Aplicaciones gestionadas y sus subprocesos, y los puertos que declaran frente a los puertos en los que responden |
| `disk` | Espacio libre en el sistema de archivos de la instancia y estado de RAID o NVMe en Linux. [Inspeccionar una alerta de almacenamiento](./diagnostics.md#host-storage-health). |
| `infra` | Contenedores de infraestructura, su estado de salud, sus puertos publicados y contenedores desvinculados del stack |
| `db` | Accesibilidad, las tablas que necesita el daemon, migraciones pendientes y una tabla que esté inflada en lugar de ser simplemente grande |
| `build` | Fuentes más recientes que su resultado de compilación, fuentes nunca compiladas y un daemon más antiguo que la compilación que está ejecutando |
| `webapp` | Si la consola se está sirviendo y si su proxy alcanza al daemon |
| `logs` | Un mensaje que domina los errores del día; repetición dominante cuando ningún mensaje único lo hace; líneas almacenadas dos veces; una operación que se reintenta sin límite |
| `alerts` | Reglas de alerta habilitadas cuya expresión nunca puede activarse |
| `metrics` | Si está llegando alguna lectura de CPU o memoria |
| `project` | La configuración de cada proyecto registrado, leída desde el archivo en lugar de desde el daemon |
| `auth` | Qué métodos RPC responden sin credenciales y si el daemon es accesible desde fuera de este host |
| `doctor` | Una comprobación que falló por cuenta propia, de modo que una omisión nunca sea silenciosa |

| Opción | Efecto |
| ------ | ------ |
| `--json` | Salida legible por máquina (véase más abajo) |

El código de salida es `1` cuando algún hallazgo tiene severidad `error`, por lo que
funciona como puerta de control en CI.

**Qué significa «no se encontraron problemas».** Una comprobación que no puede ejecutarse se
informa por separado de una que se ejecutó y no encontró nada:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Una base de datos inaccesible arrastra consigo cinco comprobaciones y un
daemon que no responde arrastra siete. Sin esa sección, una
omisión silenciosa y un resultado limpio se imprimen de forma idéntica y orientan al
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

`ok` significa «no se encontró nada»; `complete` significa «se examinó
todo». Una puerta de control que lee únicamente `ok` no puede distinguir una instalación
saludable de una que no fue examinada.

Los hallazgos llevan un `id` estable — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable`, entre otros. Una entrada en `skipped` indica el
`id` bajo el cual habría informado su comprobación, o `prefix.*` cuando una comprobación
informa varios.

Conviene conocer `project.config-unloadable` antes de necesitarlo:
el daemon se niega a iniciarse con una configuración que no puede cargar,
en lugar de arrancar sin aplicaciones, por lo que este hallazgo es lo que habría indicado un
`omnitron up` fallido en el directorio de ese proyecto. La
comprobación lee los archivos en lugar de consultar al daemon, porque un
daemon que mantiene una configuración cargada hace horas no puede saber si el
archivo se editó desde entonces.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Diagnósticos detallados para una aplicación: servicios expuestos, desglose de
memoria y solicitudes pendientes.

| Opción | Efecto |
| ------ | ------ |
| `--graph` | Renderizar el grafo de dependencias de DI en vivo en lugar de memoria/servicios |
| `--format <mermaid|dot|json>` | Formato del grafo (por defecto `mermaid`) |
| `--focus <token>` | Restringir el grafo a un token y su clausura |
| `--direction <ancestors|descendants|both>` | Dirección de la clausura (por defecto `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Invocar un método RPC en una aplicación gestionada:

```bash
omnitron exec api users findById u_42
```

Los argumentos se analizan como JSON cuando parecen JSON; de lo contrario,
como cadenas de texto.

### `omnitron env <app>` {#omnitron-env-app}

Mostrar las variables de entorno resueltas para una aplicación (tras combinar
las anulaciones de proyecto / stack / por aplicación).

## Daemons remotos {#remote-daemons}

Use las mismas [comprobaciones de roles y procesos](#check-a-running-node) para nodos locales y remotos.

| Comando | Efecto |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Registrar un remoto (puerto por defecto `9700`) |
| `omnitron remote remove <alias>` | Eliminar el registro |
| `omnitron remote list` | Listar los remotos registrados |
| `omnitron remote status <alias>` | Inspeccionar roles en ejecución, observaciones del propietario y procesos de aplicación |

## Operaciones de flota {#fleet-operations}

Agregar datos entre todos los remotos (y el daemon local).

| Comando | Efecto |
| ------- | ------ |
| `omnitron fleet status` | Estado en toda la flota |
| `omnitron fleet health` | Salud en toda la flota |
| `omnitron fleet metrics` | Métricas agregadas en toda la flota |

Para un sistema Linux registrado, siga [entrega y transición](./cluster.md#linux-system-delivery).
Para artefactos de aplicación, consulte [preparación y publicación del gateway](./releases.md#prepare-gateway).

## Clúster (elección de líder) {#cluster-leader-election}

| Comando | Efecto |
| ------- | ------ |
| `omnitron cluster status` | Autoridad confirmada, motivo, vigencia de la concesión, época y operaciones acotadas al destinatario. Admite `--json` |
| `omnitron cluster step-down` | Liberar la concesión actual como administrador |

Las operaciones de clúster requieren `cluster.enabled: true` en la
configuración del daemon.

## Secretos (cifrados en reposo) {#secrets-encrypted-at-rest}

| Comando | Efecto |
| ------- | ------ |
| `omnitron secret set <key>` | Almacenar un secreto mediante entrada oculta en terminal o entrada estándar (stdin) |
| `omnitron secret set <key> --stdin` | Entrada explícita por stdin para automatización |
| `omnitron secret get <key>` | Leer un secreto descifrado |
| `omnitron secret list` | Listar todas las claves (valores ocultos) |
| `omnitron secret delete <key>` | Eliminar un secreto |

El daemon almacena un sobre cifrado en su almacén de estado SQLite; el antiguo
`~/.omnitron/secrets.enc` es una fuente de migración heredada. Un daemon en ejecución es el propietario de
las escrituras en la bóveda. Una escritura RPC rechazada nunca recurre a modificar sus archivos.

Omita el valor para introducirlo sin eco en una terminal, o proporciónelo desde una fuente
segura por stdin. La entrada está limitada a 64 KiB; se elimina un salto de línea final LF o CRLF.
Se rechazan las entradas vacías y las fuentes conflictivas entre argumento posicional y `--stdin`. Los valores
posicionales siguen siendo compatibles, pero emiten una advertencia porque el historial del shell y los argumentos
de proceso pueden exponerlos. `secret get` imprime deliberadamente el valor; úselo
solo cuando esa salida sea intencionada.

Mantenga las referencias en la configuración del proyecto, por ejemplo
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Las referencias limitan
qué aplicación recibe el valor. No coloque credenciales en archivos fuente,
paquetes de frontend ni argumentos de comandos. El cifrado en reposo no elimina la
necesidad de proteger la frase de contraseña de la bóveda, las copias de seguridad de estado y la cuenta del host.

El despliegue remoto envía la configuración resuelta y el entorno de migración a través
del canal stdin de SSH de Xec, en lugar de incrustar credenciales en los argumentos del comando.
La concesión de despliegue existente sigue acotando esas operaciones. La configuración del nodo
se materializa en archivos privados (0600) para que las aplicaciones puedan reiniciarse con independencia
del controlador; un administrador de ese host puede leerla. La salida de la migración
utiliza el redactor de diagnóstico común, pero las aplicaciones deben seguir evitando imprimir
los valores secretos por sí mismas. Las migraciones fallidas o interrumpidas no se reintentan
automáticamente: inspeccione su registro antes de decidir si volver a ejecutarlas.

## Despliegue {#deployment}

### Despliegue y reversión de stacks {#stack-deployment-and-rollback}

Despliegue una versión compilada con `omnitron stack start <project> <stack> --release <id>`.
Volver a una versión anterior utiliza ese mismo flujo de trabajo con el ID anterior
revisado. Siguen aplicándose la admisión, las comprobaciones de transferencia aplicables y la disponibilidad. Para un stack local, consulte [Fijar un stack local](./releases.md#pin-a-local-stack) para la preparación, el cambio controlado y la reversión.

`omnitron deploy app` y `omnitron rollback` son rechazos conservados: salen con un código
distinto de cero sin modificar las aplicaciones. Su antigua ruta por aplicación podía reiniciar
el código actual, pero no podía instalar una versión solicitada ni restaurar un artefacto
anterior. Las mutaciones RPC correspondientes también se rechazan antes de realizar cambios en la base de datos o en los procesos. Aceptar una etiqueta de estrategia en un registro histórico no implica ningún despliegue progresivo (rolling), azul-verde (blue-green) ni canario (canary).

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Compilar un artefacto de aplicación sin distribuirlo ni iniciarlo. Para compilar una versión
con commits de origen, manifiestos y puertas de control, use `omnitron release build`.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Mostrar las direcciones onion del servicio oculto de Tor para el stack
en ejecución. Comando de nivel superior; sin banderas.

## Infraestructura {#infrastructure}

Gestionar contenedores de infraestructura (Postgres / Redis / MinIO /
personalizados) aprovisionados según el `omnitronConfig.infrastructure` de cada aplicación.

| Comando | Efecto |
| ------- | ------ |
| `omnitron infra up` | Aprovisionar e iniciar todos los servicios de infraestructura |
| `omnitron infra down` | Eliminar los contenedores propiedad de la configuración independiente actual y conservar sus volúmenes. La opción heredada `--volumes` es rechazada. |
| `omnitron infra status [--stack <project>/<stack>]` (alias `infra ps`) | Inspeccionar este host, o resolver un stack registrado y mostrar sus contenedores locales o observaciones remotas por nodo. [Lectura del inventario](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Ver los registros de uno o todos los servicios de infraestructura |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Abrir la consola de PostgreSQL del stack local o ejecutar SQL una vez. El comando devuelve el estado de salida del cliente. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Abrir la consola de Redis del stack local o ejecutar un comando de Redis en la base de datos seleccionada. |
| `omnitron infra migrate [app] [--dry-run]` | En un ecosistema independiente, resolver las aplicaciones seleccionadas a scripts de migración de paquetes y ejecutar cada paquete una vez en orden de dependencias. Previsualizar los paquetes con `--dry-run`. Un script que falle detiene la secuencia e identifica su aplicación. |
| `omnitron infra reset --yes` | Recrear los contenedores propios utilizando sus volúmenes existentes. |

Las mutaciones directas de infraestructura requieren una instalación independiente. Para proyectos que declaran stacks con nombre, utilice el ciclo de vida del proyecto y del stack para aprovisionar o eliminar contenedores. Un nodo inscrito requiere admisión mediante el protocolo del ciclo de vida del clúster. Las operaciones directas de contenedores verifican la propiedad y usan el ID de Docker observado antes de la eliminación.

## Pipelines (automatización Xec) {#pipelines-xec-automation}

| Comando | Efecto |
| ------- | ------ |
| `omnitron pipeline check <file>` | Validar sin conexión una definición JSON y su grafo de dependencias. |
| `omnitron pipeline list` | Listar todos los pipelines |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Crear una definición JSON o reemplazar su revisión revisada sin sobrescribir ediciones concurrentes |
| `omnitron pipeline run <id> [--params-file <file>]` | Leer la revisión actual y enviarla para su ejecución |
| `omnitron pipeline status <runId> [--json] [--output]` | Inspeccionar pasos, intentos, estado y, opcionalmente, la salida conservada |
| `omnitron pipeline cancel <runId>` | Solicitar la cancelación y esperar la ejecución en propiedad |

Todos los métodos RPC de pipelines requieren `admin`. Los parámetros son datos, no sustituciones de código fuente. Las ejecuciones fallidas, canceladas e interrumpidas producen un código de salida distinto de cero en el comando de estado. Consulte [Automatización Xec](./automation.md) para ver definiciones, límites y comportamiento de recuperación.

## Copias de seguridad {#backups}

| Comando | Efecto |
| ------- | ------ |
| `omnitron backup create [database]` | Crea una copia de seguridad de una base de datos, o de cada base de datos de pila aprovisionada localmente si no se pasa ningún argumento |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Captura el contenido actual de objetos de un bucket |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Captura la identidad onion de una pila |
| `omnitron backup full` | Recorre las bases de datos de la pila, los buckets de MinIO declarados, las claves Tor y el estado del demonio en este host |
| `omnitron backup list` | Lista las copias de seguridad con su ID, pila, destino y bucket |
| `omnitron backup restore <id>` | Restaura al origen registrado |
| `omnitron backup schedule <target> <cron>` | Programa una base de datos, todas (`all`) las bases de datos o una pasada `full` |
| `omnitron backup schedules` | Muestra las programaciones configuradas, su último resultado y la próxima ejecución |
| `omnitron backup unschedule <target>` | Elimina una programación |

Para omitir una base de datos local de una pasada recurrente `all` o `full`, configure una
[exclusión programada de base de datos](./configuration.md#scheduled-database-exclusions)
en el demonio propietario de su programación. `omnitron backup schedules` identifica
las bases de datos disponibles únicamente para copias de seguridad manuales. Su salida JSON incluye las
`scheduledDatabaseExclusions` cargadas y los `excludedDatabases` de cada pasada. Un comando manual
`omnitron backup create catalog/dev/cache` sigue capturando la base de datos seleccionada.

Use el proyecto y la pila explícitos para las copias de seguridad de recursos. La infraestructura retenida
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
contrato Netron `OmnitronBackups`; `createArtifactBackup` acepta
`{ project, stack, kind: 'storage-objects', bucket }` o
`{ project, stack, kind: 'tor-keys' }`.

Una pasada `full` informa cada destino de forma independiente, incluidos los inventarios de buckets no declarados
y los fallos. Cubre los recursos aprovisionados en el demonio receptor;
no contacta automáticamente con demonios remotos. El inventario de buckets de MinIO proviene
de los `buckets` declarados de la pila. La captura explícita de artefactos puede nombrar otro
bucket en ese mismo servicio aprovisionado.

El contenido de los objetos fluye por la canalización compartida de copias de seguridad con concurrencia acotada.
Cada operación posee un directorio privado de credenciales; las credenciales no aparecen en los
argumentos de comandos del host. Una instantánea se publica solo después de la transferencia y la validación
del archivo. Los cambios de inventario durante la copia, los nombres de objetos no admitidos y los nombres
que colisionan en un sistema de archivos portátil provocan un fallo explícito.

Estos archivos de objetos conservan los bytes actuales, no el historial de versiones de S3, las políticas,
los metadatos de objetos ni las etiquetas. Una pasada completa no es una instantánea atómica entre servicios.
Ponga en reposo los escritores cuando se requiera consistencia de la aplicación. La restauración sobrescribe las
claves archivadas, deja intactas las demás claves y requiere un bucket existente. Si la restauración
se interrumpe, reconcilie el destino antes de reanudar los escritores.

Los volcados de bases de datos usan un archivo de preparación privado y un único plazo para el proceso local,
la compresión, las escrituras de archivo y la publicación. El presupuesto de transferencia de base de datos predeterminado es de
30 minutos por volcado o restauración. Configúrelo en cada demonio, como se describe en la
[política de copias de seguridad de bases de datos](./configuration.md#database-backup-policy). El destino
se crea de forma exclusiva; nunca se sobrescribe un archivo existente. El contenido del archivo y
el directorio contenedor se sincronizan antes de confirmar una publicación exitosa. Si no se puede confirmar la publicación
o la indexación, se conserva un destino completo y el error
nombra el archivo y la incertidumbre. Inspeccione esa ruta y el índice de copias de seguridad antes de
repetir la operación.

Los registros históricos `.meta.json` se eliminan solo después de que el índice SQLite confirme
de forma duradera la misma identidad y metadatos. Un error de base de datos, un registro en conflicto o
una eliminación de archivo fallida conserva el origen para un reintento posterior. Esto protege el índice;
no verifica que un archivo pueda restaurar los datos de su aplicación.

Las solicitudes fallidas, la captura parcial y una pasada de captura vacía devuelven un código de salida de la CLI
distinto de cero. Las mutaciones de restauración y programación requieren una confirmación positiva.
Los comandos de lectura distinguen los datos de diagnóstico faltantes de un índice vacío y siguen
mostrando las pilas sin cobertura cuando no existen copias de seguridad ni programaciones. Una pasada programada
fallida previamente permanece como advertencia en una consulta de estado que por lo demás es exitosa.

`omnitron backup schedules` informa el presupuesto efectivo de transferencia de base de datos junto a
las programaciones y sus últimos resultados; `--json` devuelve los mismos datos de diagnóstico.
Un presupuesto vencido es una operación fallida, nunca una copia de seguridad parcial exitosa.
Las restauraciones de PostgreSQL ignoran los archivos de inicio personales de `psql` y se detienen en el primer error
SQL. Ni un error SQL ni un tiempo de espera agotado revierten las sentencias ya aplicadas al
destino: la restauración no es una única transacción. Mantenga los escritores detenidos e
inspeccione el destino antes de decidir si vuelve a restaurar o recupera
de otra manera.

Que un cliente local de Docker finalice no demuestra que su comando dentro del contenedor se haya
detenido. La canalización informa la limpieza sin resolver en lugar de afirmar la terminación.
El presupuesto de base de datos se aplica a cada volcado o restauración de PostgreSQL en este demonio;
las transferencias S3 y los archivos Tor tienen límites separados. Las anulaciones por base de datos y
la terminación verificada de exec dentro del contenedor no están implementadas.

### Inspeccionar y reconciliar una operación {#backup-operation-recovery}

**Disponible desde Omnitron 0.4.13.** Estos comandos exponen el contrato de operación
`OmnitronBackups` existente. Usan los mismos recibos que el controlador;
no existe un registro de trabajos de CLI independiente.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` lista los intentos de copia de seguridad y restauración sin finalizar. Con un UUID completo
lee ese intento, incluido su historial terminal. La inspección es de solo lectura.
La cancelación y la reconciliación requieren un administrador y la revisión exacta
que se inspeccionó. Una revisión obsoleta falla sin obtener una más nueva y
repetir la acción.

`reconcile` observa la misma ejecución; nunca repite un volcado ni una restauración.
`cancel` solicita al propietario que detenga ese intento y espera su confirmación acotada.
Una reconciliación exitosa puede devolver una copia de seguridad **fallida**: eso significa que se confirmó su ejecución
detenida, no que se haya creado un archivo. Un resultado sin finalizar o desconocido
devuelve un código de salida distinto de cero y `BACKUP_OUTCOME_UNCONFIRMED`, con el recibo
completo en el error JSON. Un intento sin revisar conserva su reclamo de recurso. Ningún comando promueve
un archivo incompleto ni inventa un ID de contenedor cuando su creación no fue confirmada.

En un backend compilado con `982499fb`, una transferencia de base de datos vencida lleva el
código `BACKUP_DEADLINE_EXCEEDED`. Lea su `state` antes de actuar. Un recibo `failed`
confirma que la ejecución finalizó. Un recibo `unknown` significa que el plazo
transcurrió y la ejecución aún necesita reconciliación. El UUID de la operación vincula el
recibo al diagnóstico del demonio con la fase de transferencia y el conteo de bytes del
archivo. En compilaciones anteriores, busque la pasada programada coincidente o el error del demonio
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
evidencia de finalización ni archivo certificado. Los archivos existentes y los archivos de preparación
sin resolver permanecen intactos. El ID de operación antiguo no puede ejecutarse de nuevo. Un **nuevo** ID de copia de seguridad puede
reclamar la base de datos, mientras que la restauración y otros efectos sobre ese recurso permanecen bloqueados
hasta que la reconciliación nativa confirme que la ejecución antigua se detuvo o está ausente.
El controlador rechaza la revisión mientras aún posee el intento o está preparando un
traspaso de tiempo de ejecución. `backup operations` continúa mostrando los intentos desconocidos revisados.

Un estado de salida cero confirma únicamente que la revisión se confirmó. Después de una respuesta
interrumpida, inspeccione el recibo original en lugar de repetir la decisión con una
revisión más nueva. La cancelación y la reconciliación conservan sus propias comprobaciones de resultado.

Para un controlador anterior a este RPC, `--offline` usa el mismo diario de operaciones.
Requiere que todos los servicios gestionados estén detenidos mediante el ciclo de vida normal, el
apagado limpio del propietario registrado y evidencia de proceso nativo, y un tiempo de ejecución seleccionado
que admita la revisión de copias de seguridad. El comando **no** detiene los servicios por sí mismo. Prepare
la ventana de mantenimiento y la reversión antes de esta ruta; el comando normal en línea
no requiere ningún apagado en un controlador capaz.

Una vez que se registra una revisión, la selección del tiempo de ejecución, el reemplazo del backend y la recuperación
rechazan un controlador que no pueda preservar su historial y la restricción de restauración.
La reversión debe conservar un backend compatible, incluso si las versiones de la aplicación o el
propietario de la ejecución vuelven a sus versiones anteriores. Esta es una decisión de admisión,
no una reparación del recibo de ejecución faltante.

Las programaciones persisten entre reinicios del demonio; no se ejecutan mientras el demonio está apagado.
La captura activa, la restauración y la retención programada bloquean el traspaso del backend. La preparación
pausa la admisión de programaciones, y un traspaso abortado vuelve a armar las programaciones persistidas.

Omnitron 0.4.9 también delimita las operaciones explícitas de `OmnitronBackups.deleteBackup`.
La eliminación de archivos es asíncrona, por lo que la eliminación de archivos grandes no detiene
los RPC ni los latidos. La restauración y la eliminación de un mismo archivo se serializan; los archivos
independientes siguen siendo independientes. Una eliminación se confirma solo después de que sus archivos y
la entrada del índice se eliminan. En caso de fallo, inspeccione el ID informado antes de reintentar:
es posible que los archivos ya estén ausentes mientras el índice conserva la limpieza sin terminar.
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
| `omnitron node alert-drill <node> [--reconnect]` | Encola y verifica un [incidente de prueba marcado](./observability.md#alert-drill) desde un worker registrado. Requiere permisos de administrador. |

Usa `omnitron --json node list` para la automatización de flotas. Cada nodo incluye su ID completo, endpoints, entorno de ejecución, etiquetas y el estado más reciente. Un estado nulo significa que el controlador aún no tiene observaciones. El mismo comando funciona con controladores anteriores.

Para la autenticación con clave SSH, el registro de nodos guarda una referencia de archivo o una clave privada cifrada. Al leer o editar un nodo se muestra **Keep stored key** para una clave en línea. Cambiar el host, el puerto o la cuenta SSH de un nodo requiere una selección explícita de credenciales. Las claves en línea existentes se mueven al almacén de secretos durante el inicio. Si el almacén no está disponible, se conserva la credencial original para su recuperación y el controlador informa de la migración pendiente.

`node reconcile` es de solo lectura a menos que se proporcione `--restore`. Compara las
muestras de origen retenidas con PostgreSQL usando la marca de tiempo original, el valor y las
etiquetas normalizadas. Las muestras coincidentes se reutilizan; las muestras faltantes se restauran mediante la
transacción de almacenamiento duradero de Titan. El origen acepta la prueba solo después de esa confirmación.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` tiene como valor predeterminado `1` y acepta `1..2000`; una página contiene como máximo 256 entradas
y 2 MiB. La salida JSON incluye recuentos, filas de origen sin resolver y un objeto `continuation`.
Reanuda sus campos `after`, `through` y `epoch` usando `--after`, `--through` y
`--epoch`. Tras un acuse de recibo fallido, vuelve a intentar con el mismo cursor. Repetir una
reparación completada no genera nuevas muestras.

El origen debe admitir el protocolo de reconciliación. Un nodo anterior sin
entradas no verificadas responde sin realizar ninguna operación (no-op). Para un nodo anterior con vacíos, prepara una
actualización compatible o un worker de mantenimiento revisado; el comando no ejecuta
código SSH de forma silenciosa. Consulta [reconciliación histórica](./cluster.md#reconcile-historical-metric-receipts).

### Opciones de `omnitron node add` {#omnitron-node-add-flags}

| Opción | Obligatoria | Predeterminado |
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
`--ssh-auth` lo cambie explícitamente. Por lo tanto, un nodo existente autenticado con clave recibe una
frase de paso de clave sin necesidad de repetir `--ssh-auth key`.

## Aplicación web (interfaz de Console) {#webapp-console-ui}

| Comando | Efecto |
| ------- | ------ |
| `omnitron webapp build` | Compila el paquete de React + Vite |
| `omnitron webapp start [-f]` | Inicia Console y habilita el inicio automático; `-f, --force` reemplaza explícitamente el contenedor propiedad de esta instancia |
| `omnitron webapp stop` | Detiene Console de esta instancia y deshabilita el inicio automático |
| `omnitron webapp status` | Lee el estado del contenedor y la dirección publicada |
| `omnitron webapp open` | Abre Console, iniciándola temporalmente si es necesario sin cambiar el inicio automático |

Omnitron 0.4.13 proporciona un único ciclo de vida de Console para la CLI y el demonio. El inicio utiliza
el socket de administrador local del demonio en servicio junto con sus puertos configurados y su
política de publicación. El estado y la detención inspeccionan Docker de forma independiente, por lo que un
backend con fallos no impide detener su Console. Una actualización de entorno de ejecución activa y revisada
reserva los cambios de Console hasta que su comprobante alcanza un estado terminal.
Estas operaciones locales del ciclo de vida utilizan el bloqueo nativo de macOS/Linux.

Los cinco comandos admiten `--json` global. La salida de compilación incluye `distPath` y
`durationMs`; se captura la salida del subproceso del compilador. El inicio informa los valores observados
`running`, `healthy`, `port`, `url` y `autoStart`; la detención informa `stopped` y
`autoStart`. Un valor `autoStart` nulo significa que no existía ninguna configuración de demonio guardada para
actualizar. La apertura espera al lanzador del navegador del sistema e informa `browserOpened`
y si inició primero Console.

Los errores del ciclo de vida distinguen entre `outcome: "not-started"` (por ejemplo, el demonio
está ausente), `"unknown"` (la operación del contenedor falló y pudo haber realizado cambios
parciales) y `"applied"` (la acción de Console se completó, pero un paso posterior,
como abrir el navegador del sistema, falló). Un resultado aplicado
no es una reversión. Inspecciona `omnitron --json webapp status` antes de volver a intentarlo.


## Base de conocimiento (MCP) {#knowledge-base-mcp}

| Comando | Efecto |
| ------- | ------ |
| `omnitron kb mcp` | Inicia el servidor MCP stdio para asistentes de IA |
| `omnitron kb index [--full] [--watch]` | Reindexa la base de conocimiento |
| `omnitron kb status` | Estado y estadísticas del índice de la base de conocimiento |
| `omnitron kb query <question>` | Prueba una consulta contra la base de conocimiento |

## Códigos de salida {#exit-codes}

| Código | Significado |
| ---- | ------- |
| `0`  | Éxito |
| `1`  | Fallo general (error RPC, error de configuración, etc.) |
| `2`  | Demonio no accesible |
| `3`  | Error de autorización |

Combinado con la salida `--json`, esto es suficiente para controlar cualquier pipeline de CI o
de agentes.

## Consejos {#tips}

- **`omnitron --json status | jq ...`** — pásalo por tubería a jq para cualquier
  comprobación automatizable.
- **`omnitron logs my-app -f --grep error`** — acota el seguimiento continuo a un
  patrón frecuente.
- **`omnitron exec my-app users findById '"u_42"'`** — observa las
  comillas de la cadena JSON para el argumento.
- **`omnitron status` antes de `up`** — comprobar qué está ya
  ejecutándose evita un doble inicio accidental.
- **`omnitron --json`** en flujos de trabajo de agentes — nunca analices la
  salida con formato; no es estable.

## Lanzamientos {#releases}

`omnitron release` compila y verifica artefactos a partir de commits del proyecto y del entorno de ejecución.
Consulta [Lanzamientos y verificación](./releases.md) para ver los comandos de compilación, atestación,
transferencia al almacén de artefactos y retención.

Usa `omnitron release status <project>` para ver los estados actuales del stack, la accesibilidad
de los nodos y los recuentos de aplicaciones junto a sus últimos despliegues registrados.
`--json` contiene la misma evidencia. Un código de salida `2` indica una respuesta incompleta,
incluida una identidad de lanzamiento actual no informada; no debe interpretarse como
«nada desplegado». `release list` y `show` describen los artefactos del controlador
y el historial de auditoría, no aseguran que esos artefactos se estén ejecutando actualmente.

`omnitron release status <project> --inspect-installed` añade una inspección explícita de solo lectura
de los archivos retenidos, el arranque (bootstrap) y la compilación del framework informada de cada stack.
No reinicia las aplicaciones ni modifica su evidencia de lanzamiento. El SHA-256 del archivo
y el recuento de bytes identifican cada lanzamiento coincidente del catálogo; las modificaciones,
las coincidencias ambiguas y los backends de nodos no disponibles permanecen visibles. El JSON mantiene estos
resultados en `installed`, separados de los comprobantes de lanzamiento verificados y del historial de auditoría.
Un arranque coincidente es una comprobación parcial, no una prueba de todo el código instalado o cargado.
La operación está disponible para usuarios con rol de lectura y está sujeta a límites de nodos, archivos y tiempo.

## Comandos operativos adicionales {#additional-operational-commands}

| Comando | Comportamiento y opciones importantes |
| --- | --- |
| `omnitron stack account <project> <stack>` | Ejecuta la herramienta de cuentas del proyecto en un stack remoto. `--username` crea una cuenta y guarda su contraseña generada en el almacén de secretos; `--show` y `--census` la inspeccionan. `--remove` requiere el ID de la cuenta. El proyecto proporciona su modelo de roles y la implementación de la herramienta. |
| `omnitron stack maintenance <project> <stack> [action]` | Lee el bloqueo de mantenimiento de la pasarela por defecto. `on --minutes 15` establece un bloqueo acotado; `off` lo libera. |
| `omnitron remote restart <alias> <app>` | Reinicia la aplicación indicada en un demonio remoto registrado. |
| `omnitron fleet rollout import <runtimes...>` | Admite compilaciones de Linux selladas bajo la cuenta del controlador. Las importaciones idénticas reutilizan la entrada inmutable del catálogo. |
| `omnitron fleet rollout builds` | Lista los commits del catálogo, arquitecturas, versiones de Node y resúmenes. Admite `--json`. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Guarda un lote e inicia la cualificación. `--stage` distribuye las compilaciones coincidentes del catálogo. `--apply` envía el plan después de que cada nodo se cualifique. `--wait` sigue la cualificación o activación. Usa `--request-id <uuid>` para un envío idempotente. |
| `omnitron fleet rollout apply <id>` | Inicia la actualización revisada del backend gestionado en el orden planificado. |
| `omnitron fleet rollout status [id]` | Lee el plan guardado y el resultado de cada servidor. Usa `--wait` para hacer el seguimiento. |
| `omnitron fleet rollout reconcile <id>` | Comprueba un resultado incierto frente a la evidencia actual del nodo. |
| `omnitron fleet upgrade [nodes...]` | Compila e instala Omnitron en los nodos registrados. Comienza con `--dry-run`; `--keep` controla las versiones retenidas. Un árbol de trabajo con cambios sin confirmar requiere `--allow-dirty`. |
| `omnitron secret generate <key>` | Genera un secreto del almacén sin imprimir su valor. `--bytes` acepta de 16 a 1024, 32 por defecto; `--encoding` acepta base64, base64url o hex. |
| `omnitron secret copy <from> <to>` | Copia un valor entre claves del almacén sin imprimirlo. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Genera un valor emparejado de contraseña RPC y autenticación de bitcoind. Requiere `--user-key` y `--auth-key`. |
| `omnitron infra inspect <project/stack>` | Inspecciona los servicios del host remoto sin modificarlos. Selectores repetibles opcionales: `--unit`, `--path`, `--snap`, `--config`. Se rechazan las claves de configuración de credenciales. |
| `omnitron audit` | Lista los cambios del plano de control, del más reciente al más antiguo. Filtra con `--action`, `--resource`, `--actor` y `--before`. Continúa una página con `--before-id <entry-id>`; no combines ambas opciones de cursor. `--limit` acepta de 1 a 500, 50 por defecto. |

Los modos de limpieza de cuentas pertenecen a la herramienta del proyecto: `--leftovers` realiza un
censo, `--leftovers rehearse` previsualiza la eliminación en transacciones revertidas
y `--leftovers apply` solicita la eliminación confirmada. Inspecciona el censo y la
política del proyecto antes de aplicar la limpieza.

Los comprobantes de planes de flota exponen `backupOperations` de cada destino. La CLI y Console
muestran sus ID, revisiones y recursos antes de aplicar el plan. Los archivos completados
permanecen disponibles. Un intento finalizado no necesita cancelación; los intentos activos modificados o
nuevos requieren una nueva revisión. La reversión automática no conlleva permiso
para cancelar copias de seguridad iniciadas después de la planificación.

## Recuperación de flota e ingress del host {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` solicita al nodo seleccionado que recupere una activación de paquete desde su recibo. Usa el recibo generado por la operación correspondiente; la recuperación no es una nueva publicación ni un comando para desplegar archivos arbitrarios.

`omnitron infra ingress` gestiona el ingress propiedad del host de forma independiente a las pilas de aplicaciones. `status` lee la generación configurada y la observada; `recover` recupera una publicación interrumpida. Las operaciones basadas en manifiestos utilizan la generación esperada para comprobaciones de comparación e intercambio, de modo que un plan obsoleto no pueda sobrescribir un estado de propietario más reciente. Consulta `omnitron infra ingress --help` para ver las operaciones disponibles y proporciona el manifiesto JSON perteneciente al host y propietario previstos.

Para una ventana de mantenimiento controlada, conserva los dominios, el TLS y los puertos reservados del propietario y utiliza `[{ "path": "/", "deny": 503 }]` para las ubicaciones de cada ruta. Valida y aplica antes de modificar sus servicios o montajes estáticos. HTTPS devuelve `503`, `Retry-After: 60` y `Cache-Control: no-store`; otros propietarios conservan sus rutas. Conserva la generación anterior y la revisión del propietario de mantenimiento para `infra ingress restore`. Abre el tráfico solo después de que pasen las comprobaciones privadas de disponibilidad. Restaurar el ingress cambia el enrutamiento, no los procesos ni los datos de la aplicación. El mantenimiento persiste entre reinicios del demonio hasta que se realice una publicación o restauración explícita.

## Acceso a Console y SSH interactivo {#console-access-and-interactive-ssh}

`omnitron access` y `omnitron terminal` utilizan los mismos servicios y la misma política que Console.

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

Consulta [Acceso a Console](./access.md) para la entrada de contraseñas, la paginación de cuentas y los cambios de rol atómicos. Consulta [Espacio de trabajo SSH](./terminal.md) para los pins de host verificados de forma independiente, la propiedad de sesión y la desconexión con `Ctrl+]`.

| Comando | Resultado |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Firma la inscripción revisada en el host de puesta en servicio sin conexión. Proporciona `--key-file` y `--output` para escribir la inscripción pública firmada. [Recuperación de propietario](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Permisos RPC efectivos del demonio en ejecución |
| `omnitron access users` | Directorio seguro de cuentas, con cursor de continuación |
| `omnitron access create` | Crea una cuenta con una contraseña leída desde un prompt oculto o desde stdin |
| `omnitron access role` | Cambio de rol con comparación e intercambio y revocación de sesión |
| `omnitron access revoke` | Revoca las sesiones de una cuenta |
| `omnitron node ssh-key` | Inspecciona o confía explícitamente en una huella digital de host |
| `omnitron node ssh` | Shell interactivo a través de Xec |
| `omnitron terminal list` | Lista las sesiones propiedad de este llamador |
| `omnitron terminal close` | Cierra un terminal propio |

## Espacio de trabajo de archivos {#file-workspace}

`omnitron files` comparte el servicio de archivos auditado de Console. Los comandos incluyen `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` y `upload-abort`. Todos admiten `--json`; las mutaciones comprobadas utilizan un `--version` observado. Para un directorio, `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` elige explícitamente un archivo comprimido o una carpeta restaurada; `archive-formats --node <source> --to-node <destination>` sondea el par de nodos. Consulta [Espacio de trabajo de archivos](./files.md) para ver marcas, ejemplos, propiedad, límites y recuperación.

El JSON de detención/estado de la pila incluye un `stopOperation` duradero con confirmación por nodo. Una respuesta perdida queda sin confirmar y la CLI finaliza con error hasta que cada nodo requerido confirme la detención. Consulta [detenciones confirmadas de pilas](./projects.md#confirmed-stack-stops) para reintentos, enlaces de asignación existentes y requisitos previos de actualización.

## Véase también {#see-also}

- [Arquitectura](./architecture.md) — qué hace cada componente
- [Demonio](./daemon.md) — qué hacen realmente `up` / `down`
- [Referencia de servicios](./services-reference.md) — la superficie RPC a la que apunta cada comando de la CLI
- [Console](./console.md) — el equivalente en interfaz gráfica
