---
sidebar_position: 1
id: "es/deployment/index"
slug: "/es/docs/deployment"
title: "Despliegue"
description: "Previsualiza un cambio de stack, verifica la versión en cada proceso y planifica un retorno que preserve las nuevas escrituras."
locale: "es"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Desplegar una versión {#deploy-a-release}

En un stack de Omnitron existente, identifica la versión instalada y previsualiza
la siguiente antes de detener cualquier servicio. Para una primera instalación, [elige un destino](#choose-your-path)
y [registra el proyecto y el stack](../omnitron/projects.md).

## Inspeccionar un stack existente {#inspect-a-stack}

En estos ejemplos, `example` es el proyecto y `test` es el stack. Sustituye
los nombres registrados en tu controlador. Estos comandos solo leen el estado.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Evidencia | Qué indica | Siguiente comprobación |
| --- | --- | --- |
| Catálogo de versiones | Qué compilaciones están disponibles | Abre el manifiesto con `omnitron release show` y el ID de la versión |
| Versión seleccionada | Qué compilación pretende ejecutar el controlador | Compara las generaciones del nodo, del manifiesto y de la aplicación real |
| Estado de salud de los procesos | Qué dependencias responden en este momento | Prueba la ruta orientada al usuario a través del gateway habitual |

Un comando `release status` incompleto finaliza con el código `2`. Resuelve la evidencia faltante antes
de usar el resultado en automatización. La [referencia de la CLI](../omnitron/cli.md#releases)
también cubre la inspección de archivos instalados.

## Previsualizar el cambio {#preview-the-change}

Elige una [versión cualificada](../omnitron/releases.md#deploy-a-qualified-release).
Establece `RELEASE_ID` en tu shell con su ID exacto del catálogo. Un commit de Git por sí solo no puede identificar
el entorno de ejecución de destino, el manifiesto ni las comprobaciones de compilación exitosas.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Si el controlador necesita obtener un archivo, usa **Fetch and verify** en Console o
`omnitron stack prepare-release` con el mismo proyecto, stack e ID de versión.
La preparación puede escribir en el catálogo. Repite las comprobaciones una vez que finalice.

Revisa el destinatario, la versión, la infraestructura, el historial de migraciones y la ruta de retorno.
Cuando se requiera una revisión del despliegue, utiliza la acción exacta devuelta por el
controlador. Vuelve a comprobar una selección modificada o una revisión caducada antes de aplicarla.
Consulta las [reglas de inicio y detención](../omnitron/cli.md#stack-management).

## Seguir el lanzamiento {#follow-the-launch}

Abre la vista **Deployments** del proyecto en Console y selecciona el stack de destino.
Mantén abierta la misma actividad entre reintentos. Desde una terminal, inspecciona la transferencia
y las aplicaciones en ejecución por separado.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Si se interrumpe la conexión, [inspecciona la evidencia del receptor](../omnitron/releases.md#remote-start-evidence)
antes de reintentar. Cuando todas las generaciones previstas estén en ejecución, verifica el ID de la versión,
el manifiesto y la disponibilidad en el destinatario. Luego prueba una solicitud real a través del gateway.
Una transferencia completada por sí sola únicamente confirma la entrega.

## Elige tu camino {#choose-your-path}

| Destino | Empieza aquí |
| --- | --- |
| Un host o máquina virtual Linux | [Ejecutar con systemd](./bare-metal.md) |
| Un contenedor en un único host | [Docker Compose](./docker.md) |
| Un clúster con un planificador externo | [Kubernetes](./kubernetes.md) |
| Una plataforma de aplicaciones gestionada | [PaaS](./paas.md) |

Elige un único responsable para cada proceso. Si la plataforma externa supervisa un servicio
directamente, utiliza sus controles de despliegue y reversión para ese servicio.

## Lista de verificación operativa {#cross-cutting-concerns}

### Qué envías {#what-you-ship}

Mantén juntos los archivos cualificados, el manifiesto, las declaraciones del proyecto y los recursos estáticos.
Registra el commit de origen, la plataforma y el entorno de ejecución. [Verifica el destino de
compilación](../omnitron/releases.md#match-the-execution-target) antes de trasladar la versión.

### Qué proporciona el destino {#what-you-provide-at-the-target}

Comprueba la [versión de Node.js](../getting-started/installation.md#prerequisites),
el espacio en disco y el acceso a cada base de datos, caché y almacén de objetos declarado.
Registra las identidades de los volúmenes persistentes antes de reemplazar cualquier contenedor.

### Variables de entorno {#environment-variables--the-canonical-set}

| Configuración | Alcance |
| --- | --- |
| `OMNITRON_HOME` | Estado de la instancia. Usa el mismo directorio para el servicio y su CLI. |
| `OMNITRON_RELEASES_DIR` | [Directorio de almacenamiento de versiones](../omnitron/releases.md#choose-build-storage) absoluto existente |
| Variables de la aplicación | Definidas por las fuentes de configuración y el prefijo de entorno de cada servicio |

### Registros y métricas {#logs-and-metrics}

Usa el [estado del nodo](../omnitron/cli.md#check-a-running-node) para hacer coincidir las compilaciones por rol,
los procesos y la antigüedad de las observaciones. Compara los registros de la aplicación con la etapa fallida
y la misma generación. Un endpoint de administración saludable por sí solo no confirma
la disponibilidad de la aplicación.

### Secretos {#secrets}

Mantén las credenciales fuera del código fuente de la versión, los registros y los ejemplos de despliegue.
Configura el proveedor de secretos del destino y verifica el acceso bajo la cuenta de servicio.

### Migraciones {#migrations}

Compara el [historial de migraciones](../omnitron/releases.md#inspect-migration-provenance)
con el esquema en vivo. Ensaya una interrupción y un retorno después de nuevas escrituras.
Un inicio con `--infrastructure preserve` omite la configuración inicial y las migraciones. Usa un plan de
reconciliación revisado cuando la versión requiera cualquiera de las dos cosas.

### Copias de seguridad {#backups}

Comprueba `omnitron backup list` y `omnitron backup schedules`. Registra la base de datos,
el propietario, la marca de tiempo y un destino de restauración probado. Sin argumento de base de datos,
`omnitron backup create` apunta a todas las bases de datos del stack aprovisionadas localmente.
Consulta [alcances de copias de seguridad y comprobaciones de restauración](../omnitron/cli.md#backups).

### Disponibilidad durante un lanzamiento {#zero-downtime-deploys}

Una recarga de worker y un despliegue de stack tienen efectos diferentes. Previsualiza la detención
con `omnitron stack stop example test --dry-run` cuando sea necesario detener el servicio.
Revisa todas las aplicaciones y contenedores afectados. Deja tiempo suficiente para la recuperación de la base de datos,
la carga de la caché y las sondas de dependencias antes de fijar la ventana de mantenimiento.

### Multirregión {#multi-region}

Comienza con un único destino. Verifica su versión y la ruta habitual de solicitudes antes de modificar
otra región. Documenta cómo comparten los datos las regiones y qué copia acepta escrituras.

### Lista de verificación de observabilidad {#observability-checklist}

- Compara las versiones seleccionadas y en ejecución de cada aplicación.
- Confirma generaciones de procesos estables y recuentos de reinicios a lo largo de varias sondas.
- Verifica las dependencias y una solicitud de usuario a través del ingress habitual.

### Lista de verificación de seguridad {#security-checklist-deploy-time}

- Confirma la identidad del destinatario y el alcance de acceso para la operación.
- Mantén las interfaces administrativas en la red de gestión prevista.
- Comprueba el digest de la versión y el origen de los artefactos de recuperación.

### Reversión {#rollback}

Elige la última versión cualificada que pueda leer el esquema **actual** y los nuevos
registros. Repite [la previsualización](#preview-the-change) con ese ID de versión y el
destinatario actual. Si descartara escrituras, utiliza la versión de recuperación compatible
probada o detén el proceso y revisa el plan de recuperación de datos.

Aplica la acción revisada y repite la [verificación del lanzamiento](#follow-the-launch).
Los comandos heredados por aplicación rechazan el despliegue y la reversión.
[Consulta el comportamiento de la CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Mantén estas guías a mano {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) cubre las actualizaciones de servicios.
[Kubernetes](./kubernetes.md#topology) muestra qué controlador posee cada proceso.

## Ver también {#see-also}

- [Compilar e inspeccionar una versión](../omnitron/releases.md#build-and-inspect)
- [Arquitectura de nodos y flotas](../omnitron/architecture.md)
- [Operaciones de proyectos y stacks](../omnitron/projects.md)
