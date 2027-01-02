---
sidebar_position: 5
id: "es/deployment/bare-metal"
slug: "/es/docs/deployment/bare-metal"
title: "Linux con systemd"
description: "Identifique el alcance del servicio, prepare la supervisión y verifique una versión en un host o máquina virtual Linux."
locale: "es"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Ejecutar Omnitron en Linux con systemd {#run-omnitron-on-linux-with-systemd}

Comience con la cuenta de servicio y su directorio de instancia. En un host
existente, inspeccione la instalación actual antes de cambiar las unidades, el
entorno de ejecución o la selección de aplicaciones. Conserve las compilaciones
de rol actuales y los ID de versión de aplicación para recuperación.

## Topología {#topology}

En [modo residente](../omnitron/architecture.md#component-map), systemd supervisa
al propietario y al guardián. El guardián supervisa el backend. El propietario
ejecuta los procesos de aplicación, que pueden sobrevivir a un traspaso de
backend compatible.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Compruebe el modo real con `omnitron status`. Un demonio independiente puede tener
un único servicio. Utilice la información de roles reportada por su instalación.

## Requisitos previos {#prerequisites}

- Compruebe los [requisitos del entorno de ejecución](../getting-started/installation.md#prerequisites)
  para la CLI y las aplicaciones.
- Elija una cuenta y un directorio de instancia persistente. Utilice el mismo
  `OMNITRON_HOME` cuando inspeccione esa instancia.
- Verifique el espacio en disco para el nuevo entorno de ejecución, la versión
  retenida y los datos de recuperación. Confirme que la cuenta de servicio puede
  leer la configuración de la aplicación.

```bash
node --version
omnitron --version
omnitron service status
```

## Distribuir la compilación {#ship-the-build}

Compile y califique la aplicación en un destino compatible.
[Prepare la versión](../omnitron/releases.md#deploy-a-qualified-release)
en el controlador y verifique su destinatario. Una versión de aplicación y el
entorno de ejecución de Omnitron tienen identidades y procedimientos de
actualización independientes.

## Elegir el alcance del servicio {#systemd-unit}

| Alcance | Directorio de unidades | Límite operativo |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Administrado por el gestor de usuario de la cuenta de servicio |
| `system` | `/etc/systemd/system/` | Instalación a nivel de host con revisión administrativa |

Para una instalación residente existente con un entorno de ejecución sellado
seleccionado, prepare las definiciones de servicio propuestas bajo el alcance
previsto. Este ejemplo utiliza el gestor de usuario. La preparación escribe un
plan y deja intactos los procesos en ejecución.

```bash
omnitron service install --scope user --prepare
```

Compruebe los hashes del entorno de ejecución, el alcance y la identidad de la
instancia. Un propietario seleccionado de forma independiente debe cumplir los
requisitos del backend. Para un host limpio con Debian o Ubuntu x86-64, puede
publicar una distribución verificada de Linux x64 `v24.10.0` en el controlador
con `pnpm exec xec publish-initial-runtime` y ejecutar **Nodes → Install Omnitron**
en Console (lo cual crea la cuenta bloqueada `omnitron` en
`/var/lib/omnitron-node`, instala los paquetes de sistema operativo faltantes,
habilita systemd linger y ambas unidades `/etc/systemd/system`, verifica los
tres roles e inscribe las actualizaciones administradas sin necesidad de Node,
npm ni una copia del repositorio en el destino). Como alternativa, para poner en
servicio manualmente un host Linux vacío como esclavo de sistema residente con
cuenta dedicada, inicialice únicamente la política de esclavo residente
(`omnitron service initialize-system-slave --check` y luego `<review>`), ejecute
`omnitron service install --scope system --prepare`, publique el primer registro
privado de supervisión (`omnitron service publish-initial-system-plan --check` y
luego `<review>`) y solicite al administrador root que revise e instale el par
de unidades detenidas `/etc/systemd/system` con `omnitron service
system-pair-initial review|install|observe --publication <base64url>` en un
entorno limpio. En un esclavo de sistema inicial sin modificar, sin Docker y sin
cargas de trabajo, `omnitron health` informa que Docker es `not-required` hasta
que se introduce Docker o una carga de trabajo; si Docker sin privilegios de root
ya se ejecuta para la cuenta de servicio, la primera preparación del sistema
registra su socket `DOCKER_HOST` verificado. Consulte [preparación de servicios
y pares del sistema](../omnitron/cli.md#omnitron-service-installuninstallstatus) y
[entrega de sistemas Linux](../omnitron/cluster.md#linux-system-delivery) para
conocer los pasos de la cuenta Linux dedicada y del administrador.

## Habilitar y verificar {#enable--start}

Para el alcance de usuario anterior, la instalación utiliza `omnitron service install --scope user`.
Instale únicamente después de revisar el plan y completar cualquier apagado
necesario. Si proporcionó un hash de propietario durante la preparación, indique
el mismo hash al instalar. Conserve el plan y el entorno de ejecución anteriores
disponibles hasta la aceptación.

Vuelva a leer el resultado bajo la misma cuenta.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Para el alcance del sistema, inspeccione el gestor del sistema sin `--user`.
Haga coincidir los commits del propietario, del guardián y del backend con el
plan. Investigue cualquier observación de propietario ausente u obsoleta antes
de cambiar las aplicaciones.

## Configuración de la base de datos {#database-setup}

Identifique la base de datos y el volumen utilizados por cada servicio. Compare
el esquema activo con el [historial de migraciones](../omnitron/releases.md#inspect-migration-provenance).
Pruebe la recuperación en una copia aislada antes de aceptar un cambio de esquema.

## Proxy inverso {#reverse-proxy-nginx}

Enrute el nombre de host público hacia la puerta de enlace de la aplicación
prevista. Mantenga privado el receptor de administración. Verifique una solicitud
de usuario normal a través de la ruta pública y una comprobación de disponibilidad
separada para cada dependencia.

## Certificados TLS {#tls-via-lets-encrypt}

Utilice el proveedor de certificados configurado para su ingreso. Confirme el
nombre de host, la cadena y la ruta de renovación desde fuera del host después
de un cambio de proxy.

## Actualización {#updating}

| Cambio | Procedimiento |
| --- | --- |
| Código de aplicación | [Revisar y lanzar una versión](./index.md#preview-the-change) |
| Solo backend | Compruebe la [identidad y traspaso de roles](../omnitron/architecture.md#component-map) y verifique que las generaciones de aplicaciones sobreviven |
| Propietario o guardián | Revise las definiciones de servicio, el tiempo de inactividad, los datos retenidos y el plan de retorno antes de reemplazar los roles |

Si la administración se desconecta, [inspeccione el intento existente](../omnitron/releases.md#remote-start-evidence)
antes de emitir un segundo cambio. Es posible que un nuevo propietario deba
verificar o reinstalar los artefactos de aplicación seleccionados. Confirme el
despliegue en el destinatario.

## Copias de seguridad {#backups}

Compruebe la [programación y los resultados reales de las copias de seguridad](../omnitron/cli.md#backups)
en el demonio responsable de cada base de datos. Incluya los volúmenes externos
en el plan de recuperación. Un cambio de versión por sí solo no puede restaurar
el contenido de la base de datos.

## Flota multiservidor {#multi-server-fleet}

Para cada host, ejecute las [comprobaciones de estado remotas](../omnitron/cli.md#check-a-running-node)
y registre los roles actuales. Utilice el [flujo de trabajo de Fleet](../omnitron/cli.md#fleet-operations)
para realizar cambios en el entorno de ejecución entre los nodos registrados.

## Monitorización {#monitoring}

Compare el estado del servicio con `omnitron stack status example test` para el
proyecto y el stack registrados. Inspeccione el mismo intervalo de tiempo en los
registros de la aplicación y en el journal. Para servicios de usuario, ejecute
el siguiente comando.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Cortafuegos {#firewall}

Inventaríe los receptores reales y los clientes permitidos en este host.
Verifique que solo el ingreso previsto sea accesible públicamente y que la ruta
de administración funcione desde el controlador.

## Lista de verificación de endurecimiento {#hardening-checklist}

- Compruebe la identidad del servicio y los permisos en sus archivos de estado y credenciales.
- Mantenga los secretos fuera de los archivos comprimidos y registros de la aplicación.
- Verifique que el entorno de ejecución retenido y la versión anterior sigan estando disponibles.
- Pruebe una recuperación con los datos que los usuarios habrían escrito después del despliegue.

## Cuándo elegir un host Linux {#when-bare-metal-beats-dockerk8s}

Elija este modelo cuando su equipo administra el host, el almacenamiento, el
ingreso y la recuperación. Si un planificador ya controla las réplicas de la
aplicación, utilice sus controles de ciclo de vida y salud para esas cargas de
trabajo.

## Véase también {#see-also}

- [Lista de verificación de despliegue](./index.md)
- [Operaciones de proyectos y stacks](../omnitron/projects.md)
- [Copias de seguridad y recuperación de datos](../omnitron/cli.md#backups)
