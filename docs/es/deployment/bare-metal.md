---
sidebar_position: 5
id: "es/deployment/bare-metal"
slug: "/es/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifica el alcance del servicio, prepara la supervisión y verifica una publicación en un host o máquina virtual Linux."
locale: "es"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Ejecutar Omnitron en Linux con systemd {#run-omnitron-on-linux-with-systemd}

Comienza con la cuenta de servicio y su directorio de instancia. En un host existente,
inspecciona la instalación actual antes de cambiar las unidades, el entorno de ejecución o la
selección de aplicaciones. Conserva las compilaciones de roles actuales y los ID de publicación de las aplicaciones para recuperación.

## Topología {#topology}

En el [modo residente](../omnitron/architecture.md#component-map), systemd supervisa
al propietario y al guardián. El guardián supervisa al backend. El propietario ejecuta
los procesos de la aplicación, los cuales pueden sobrevivir a un traspaso compatible del backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Comprueba el modo real con `omnitron status`. Un demonio independiente puede tener un
único servicio. Utiliza la información de roles que reporta tu instalación.

## Requisitos previos {#prerequisites}

- Revisa los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites)
  para la CLI y las aplicaciones.
- Elige una cuenta y un directorio de instancia persistente. Usa el mismo
  `OMNITRON_HOME` cuando inspecciones esa instancia.
- Comprueba el espacio en disco para el nuevo entorno de ejecución, la publicación retenida y los datos de recuperación.
  Confirma que la cuenta de servicio pueda leer la configuración de la aplicación.

```bash
node --version
omnitron --version
omnitron service status
```

## Enviar la compilación {#ship-the-build}

Compila y califica la aplicación en un destino compatible.
[Prepara la publicación](../omnitron/releases.md#deploy-a-qualified-release)
en el controlador y verifica su destinatario. Una publicación de aplicación y el
entorno de ejecución de Omnitron tienen identidades y procedimientos de actualización independientes.

## Elegir un alcance de servicio {#systemd-unit}

| Alcance | Directorio de unidades | Límite operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Administrado por el gestor de usuario de la cuenta de servicio |
| `system` | `/etc/systemd/system/` | Instalación a nivel de host con revisión administrativa |

Para una instalación residente existente con un entorno de ejecución sellado seleccionado, prepara
las definiciones de servicio propuestas bajo el alcance previsto. Este ejemplo usa
el gestor de usuario. La preparación escribe un plan y no modifica los procesos en ejecución.

```bash
omnitron service install --scope user --prepare
```

Comprueba los hashes del entorno de ejecución, el alcance y la identidad de la instancia. Un propietario
seleccionado de forma independiente debe cumplir los requisitos del backend. Para un host Linux vacío que se
aprovisione como esclavo del sistema residente con cuenta dedicada, inicializa únicamente la
política de esclavo residente (`omnitron service initialize-system-slave --check` y luego
`<review>`), ejecuta `omnitron service install --scope system --prepare`, publica
el primer registro privado de supervisión (`omnitron service publish-initial-system-plan --check`
y luego `<review>`), y haz que el administrador root revise e instale
el par de unidades detenido en `/etc/systemd/system` con `omnitron service system-pair-initial review|install|observe --publication <base64url>`
en un entorno limpio. Consulta [preparación de servicios y pares del
sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) y
[entrega del sistema en Linux](../omnitron/cluster.md#linux-system-delivery) para ver los
pasos de la cuenta dedicada de Linux y del administrador.

## Habilitar y verificar {#enable--start}

Para el alcance de usuario anterior, la instalación usa `omnitron service install --scope user`.
Instala solo después de revisar el plan y completar cualquier apagado necesario.
Si proporcionaste un hash de propietario durante la preparación, indica el mismo hash al instalar.
Mantén disponibles el plan y el entorno de ejecución anteriores hasta la aceptación.

Lee el resultado bajo la misma cuenta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para el alcance del sistema, inspecciona el gestor del sistema sin `--user`. Haz coincidir los commits
del propietario, el guardián y el backend con el plan. Investiga cualquier observación faltante u obsoleta del propietario
antes de cambiar las aplicaciones.

## Configuración de la base de datos {#database-setup}

Identifica la base de datos y el volumen que utiliza cada servicio. Compara el esquema
en vivo con el [historial de migraciones](../omnitron/releases.md#inspect-migration-provenance).
Prueba la recuperación sobre una copia aislada antes de aceptar un cambio de esquema.

## Proxy inverso {#reverse-proxy-nginx}

Enruta el nombre de host público hacia la puerta de enlace de la aplicación prevista. Mantén privado el
listener de administración. Verifica una solicitud de usuario normal a través de la ruta
pública y una comprobación de preparación independiente para cada dependencia.

## Certificados TLS {#tls-via-lets-encrypt}

Usa el proveedor de certificados configurado para tu entrada (ingress). Confirma el nombre de host,
la cadena y la ruta de renovación desde fuera del host después de un cambio en el proxy.

## Actualización {#updating}

| Cambio | Procedimiento |
| --- | --- |
| Código de la aplicación | [Revisar y lanzar una publicación](./index.md#preview-the-change) |
| Solo backend | Comprueba la [identidad de rol y el traspaso](../omnitron/architecture.md#component-map) y verifica que las generaciones de la aplicación sobrevivan |
| Propietario o guardián | Revisa las definiciones de servicio, el tiempo de inactividad, los datos retenidos y el plan de retorno antes de reemplazar los roles |

Si la administración se desconecta, [inspecciona el intento existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir un segundo cambio. Es posible que un nuevo propietario deba verificar o reinstalar
los artefactos de aplicación seleccionados. Confirma el despliegue en el destinatario.

## Copias de seguridad {#backups}

Comprueba la [programación y los resultados reales de las copias de seguridad](../omnitron/cli.md#backups)
en el demonio responsable de cada base de datos. Incluye los volúmenes externos en el
plan de recuperación. Un cambio de publicación por sí solo no puede restaurar el contenido de la base de datos.

## Flota multiservidor {#multi-server-fleet}

En cada host, ejecuta las [comprobaciones de estado remoto](../omnitron/cli.md#check-a-running-node)
y registra los roles actuales. Usa el [flujo de trabajo de Fleet](../omnitron/cli.md#fleet-operations)
para realizar cambios en el entorno de ejecución entre los nodos registrados.

## Monitoreo {#monitoring}

Compara el estado del servicio con `omnitron stack status example test` para el
proyecto y la pila registrados. Inspecciona el mismo intervalo de tiempo en los registros
de la aplicación y en el journal. Para servicios de usuario, ejecuta el siguiente comando.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Haz un inventario de los listeners reales y de los clientes permitidos en este host. Verifica que
solo la entrada prevista sea accesible públicamente y que la ruta de administración
funcione desde el controlador.

## Lista de verificación de endurecimiento {#hardening-checklist}

- Comprueba la identidad del servicio y los permisos sobre sus archivos de estado y credenciales.
- Mantén los secretos fuera de los archivos de aplicación y de los registros.
- Verifica que el entorno de ejecución retenido y la publicación anterior sigan estando disponibles.
- Prueba una recuperación con los datos que los usuarios habrían escrito después del despliegue.

## Cuándo elegir un host Linux {#when-bare-metal-beats-dockerk8s}

Elige este modelo cuando tu equipo administra el host, el almacenamiento, la entrada (ingress) y la
recuperación. Si un planificador ya administra las réplicas de la aplicación, utiliza sus controles de ciclo de vida
y estado de salud para esas cargas de trabajo.

## Véase también {#see-also}

- [Lista de verificación de despliegue](./index.md)
- [Operaciones de proyectos y pilas](../omnitron/projects.md)
- [Copias de seguridad y recuperación de datos](../omnitron/cli.md#backups)
