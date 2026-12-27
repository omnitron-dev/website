---
sidebar_position: 5
id: "es/deployment/bare-metal"
slug: "/es/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifica el ámbito del servicio, prepara la supervisión y verifica una versión en un host o máquina virtual Linux."
locale: "es"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Ejecutar Omnitron en Linux con systemd {#run-omnitron-on-linux-with-systemd}

Comienza con la cuenta de servicio y su directorio de instancia. En un host existente,
inspecciona la instalación actual antes de cambiar las unidades, el entorno de ejecución o la
selección de aplicaciones. Conserva las compilaciones de roles actuales y los ID de versión de la aplicación para recuperación.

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
único servicio. Usa la información de roles reportada por tu instalación.

## Requisitos previos {#prerequisites}

- Consulta los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites)
  para la CLI y las aplicaciones.
- Elige una cuenta y un directorio de instancia persistente. Usa la misma variable
  `OMNITRON_HOME` cuando inspecciones esa instancia.
- Comprueba el espacio en disco para el nuevo entorno de ejecución, la versión retenida y los datos de recuperación.
  Confirma que la cuenta de servicio pueda leer la configuración de la aplicación.

```bash
node --version
omnitron --version
omnitron service status
```

## Enviar la compilación {#ship-the-build}

Compila y califica la aplicación en un destino compatible.
[Prepara la versión](../omnitron/releases.md#deploy-a-qualified-release)
en el controlador y verifica su destinatario. Una versión de la aplicación y el
entorno de ejecución de Omnitron tienen identidades y procedimientos de actualización independientes.

## Elegir un ámbito de servicio {#systemd-unit}

| Ámbito | Directorio de unidades | Límite operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Administrado por el gestor de usuario de la cuenta de servicio |
| `system` | `/etc/systemd/system/` | Instalación a nivel de host con revisión administrativa |

Para una instalación residente existente con un entorno de ejecución sellado seleccionado, prepara
las definiciones de servicio propuestas bajo el ámbito previsto. Este ejemplo usa
el gestor de usuario. La preparación escribe un plan y deja intactos los procesos en ejecución.

```bash
omnitron service install --scope user --prepare
```

Comprueba los hashes del entorno de ejecución, el ámbito y la identidad de la instancia. Un propietario
seleccionado de forma independiente debe cumplir con los requisitos del backend. Consulta [preparación de servicios y pares
del sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) para ver los pasos de la cuenta
dedicada de Linux y del administrador.

## Habilitar y verificar {#enable--start}

Para el ámbito de usuario anterior, la instalación usa `omnitron service install --scope user`.
Instala solo después de revisar el plan y completar cualquier apagado requerido.
Si proporcionaste un hash de propietario durante la preparación, proporciona el mismo hash en la instalación.
Mantén disponibles el plan y el entorno de ejecución anteriores hasta su aceptación.

Lee el resultado bajo la misma cuenta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para el ámbito de sistema, inspecciona el gestor del sistema sin `--user`. Haz coincidir los commits del propietario,
del guardián y del backend con el plan. Investiga cualquier observación de propietario faltante o desactualizada
antes de cambiar las aplicaciones.

## Configuración de la base de datos {#database-setup}

Identifica la base de datos y el volumen utilizados por cada servicio. Compara el esquema
en vivo con el [historial de migraciones](../omnitron/releases.md#inspect-migration-provenance).
Prueba la recuperación contra una copia aislada antes de aceptar un cambio de esquema.

## Proxy inverso {#reverse-proxy-nginx}

Enruta el nombre de host público hacia la puerta de enlace de la aplicación prevista. Mantén privado
el punto de escucha de administración. Verifica una solicitud de usuario normal a través de la ruta
pública y una comprobación de disponibilidad independiente para cada dependencia.

## Certificados TLS {#tls-via-lets-encrypt}

Usa el proveedor de certificados configurado para tu entrada. Confirma el nombre de host,
la cadena y la ruta de renovación desde fuera del host después de un cambio de proxy.

## Actualización {#updating}

| Cambio | Procedimiento |
| --- | --- |
| Código de la aplicación | [Revisar y lanzar una versión](./index.md#preview-the-change) |
| Solo backend | Comprueba la [identidad de rol y el traspaso](../omnitron/architecture.md#component-map) y verifica que las generaciones de la aplicación sobrevivan |
| Propietario o guardián | Revisa las definiciones de servicio, el tiempo de inactividad, los datos retenidos y el plan de retorno antes de reemplazar los roles |

Si la administración se desconecta, [inspecciona el intento existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir un segundo cambio. Un nuevo propietario puede necesitar verificar o reinstalar
los artefactos de aplicación seleccionados. Confirma el despliegue en el destinatario.

## Copias de seguridad {#backups}

Comprueba la [programación y los resultados reales de las copias de seguridad](../omnitron/cli.md#backups)
en el demonio responsable de cada base de datos. Incluye los volúmenes externos en el
plan de recuperación. Un cambio de versión por sí solo no puede restaurar el contenido de la base de datos.

## Flota multiservidor {#multi-server-fleet}

Para cada host, ejecuta las [comprobaciones de estado remotas](../omnitron/cli.md#check-a-running-node)
y registra los roles actuales. Usa el [flujo de trabajo de Fleet](../omnitron/cli.md#fleet-operations)
para cambios del entorno de ejecución en nodos registrados.

## Monitoreo {#monitoring}

Compara el estado del servicio con `omnitron stack status example test` para el
proyecto y la pila registrados. Inspecciona el mismo rango de tiempo en los registros de la aplicación
y en el journal. Para servicios de usuario, ejecuta el siguiente comando.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Firewall {#firewall}

Haz un inventario de los puntos de escucha reales y los clientes permitidos en este host. Verifica que
solo la entrada prevista sea accesible públicamente y que la ruta de administración
funcione desde el controlador.

## Lista de verificación de endurecimiento {#hardening-checklist}

- Comprueba la identidad del servicio y los permisos en sus archivos de estado y credenciales.
- Mantén los secretos fuera de los archivos comprimidos y registros de la aplicación.
- Verifica que el entorno de ejecución retenido y la versión anterior sigan disponibles.
- Prueba una recuperación con los datos que los usuarios habrían escrito después del despliegue.

## Cuándo elegir un host Linux {#when-bare-metal-beats-dockerk8s}

Elige este modelo cuando tu equipo administra el host, el almacenamiento, la entrada y la
recuperación. Si un planificador ya es dueño de las réplicas de la aplicación, usa sus controles
de ciclo de vida y estado para esas cargas de trabajo.

## Consulta también {#see-also}

- [Lista de verificación de despliegue](./index.md)
- [Operaciones de proyectos y pilas](../omnitron/projects.md)
- [Copias de seguridad y recuperación de datos](../omnitron/cli.md#backups)
