---
id: "es/omnitron/terminal"
slug: "/es/docs/omnitron/terminal"
title: "Espacio de trabajo SSH"
description: "Múltiples pestañas SSH mediante Xec, con claves de host fijadas, autorización en tiempo real y sesiones acotadas compartidas con la CLI."
locale: "es"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# Espacio de trabajo SSH {#ssh-workspace}

Abra **Espacio de trabajo SSH** desde la barra lateral o **SSH** en un nodo registrado. Cada pestaña crea un shell interactivo independiente utilizando la identidad SSH configurada para ese nodo. El espacio de trabajo admite vista dividida, búsqueda en el terminal, controles de fuente, copia de selección, un modo local de solo lectura y revisión antes de pegar saltos de línea o caracteres de control.

El servicio se ejecuta en un maestro con autenticación y auditoría respaldadas por PostgreSQL. El demonio posee la conexión SSH. Las credenciales permanecen en el servidor. El navegador renderiza el terminal mediante xterm.js cargado de forma diferida; la CLI utiliza el mismo servicio RPC `OmnitronTerminal`. Xec gestiona la autenticación SSH, el transporte del protocolo y el ciclo de vida del canal.

## Límite de integración {#integration-boundary}

La CLI publicada de Omnitron utiliza `SSHClient` de Xec desde `@xec-sh/ssh`. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json) declara `^0.13.10` tanto para el paquete SSH como para el paquete principal de Xec. La [lista de verificación de lanzamiento](./release-readiness.md) explica cómo cualificar una actualización del entorno de ejecución antes de activarla en un controlador.

El controlador del terminal utiliza las API de sondeo de clave de host, `connect` y `requestShell` del cliente compartido. Su referencia de conexión expone eventos del ciclo de vida; la ejecución de transporte sin procesar permanece privada. Los contratos de canal SSH y SFTP pertenecen a `@xec-sh/ssh`. Omnitron gestiona la autorización de la sesión, la selección del destino, el tamaño del PTY, la secuenciación de entrada y la retención de salida. No añade un segundo cliente de protocolo ni duplica la autenticación ni el ciclo de vida de solicitudes de Xec.

Los comandos automatizados y las cargas utilizan el adaptador de ejecución de Xec Core. Las cargas masivas poseen un motor independiente para que el cierre de una transferencia no pueda cerrar las conexiones de control. Los túneles de malla mantienen concesiones en el grupo del paquete SSH: los límites de inactividad o de vida útil no pueden cerrar una conexión con una concesión activa. Una vez que se cierra el último túnel, se reanuda la recuperación normal. Un cierre fallido del túnel se devuelve a su propietario; no se informa como una limpieza exitosa. Las sesiones de terminal interactivas mantienen sus propios límites de sesión descritos a continuación en lugar de heredar la política de inactividad de un grupo de automatización.

## Trabajo con pestañas {#working-with-tabs}

La ruta de navegación identifica el espacio de trabajo sin un título de página duplicado. El selector de nodos y **Nueva pestaña SSH** permanecen visibles; **Acciones del espacio de trabajo** contiene la verificación de clave de host, el comando CLI equivalente y el registro de auditoría.

El control de diseño muestra **1 panel** de forma predeterminada: solo se muestra la pestaña seleccionada. Seleccionar **2 paneles** habilita explícitamente la vista dividida, mostrando la pestaña seleccionada y su sesión par emparejada. Cambiar entre los dos paneles visibles intercambia la selección activa dentro de ese par sin incorporar una tercera pestaña; enfocar el panel secundario lo activa limpiamente, mientras que solo el panel principal o único toma el foco automático del teclado al montarse o cambiar el diseño. Cada panel está etiquetado con el nombre estable de su pestaña. El espacio de trabajo reparte el espacio disponible entre las dos sesiones: lado a lado cuando el área de contenido tiene al menos 960 px de ancho, y apiladas en caso contrario. Ambos paneles permanecen dentro de la ventana. Al cerrar pestañas hasta quedar una sola, el diseño se restablece a un panel. El historial de desplazamiento se desplaza dentro de cada terminal, y cambiar el tamaño de la ventana o de la barra lateral actualiza las dimensiones del PTY remoto. Las pestañas permanecen conectadas al navegar por la Console, incluidas las rutas de navegación.

Cada panel expone el modo de entrada, la búsqueda y un menú **Acciones del terminal**. **READ** desactiva la entrada local de teclado y pegado; no cambia los permisos de la cuenta remota. La búsqueda se abre con la lupa o con **Ctrl/⌘ + Shift + F**. Use **Enter** para la siguiente coincidencia, **Shift + Enter** para la coincidencia anterior y **Escape** para volver al shell. El menú de acciones ofrece copiar la selección y tamaños de texto de 10 a 24 px, con un restablecimiento a 14 px. Cada pestaña tiene su propio botón de cierre. **Delete** en una pestaña enfocada solicita la misma acción. Una sesión en ejecución requiere una confirmación que indique su destino, incluso cuando su pestaña está inactiva. Una sesión ya notificada como cerrada se elimina localmente sin otra confirmación ni llamada RPC. Si el shell finaliza mientras la confirmación está abierta, la acción pendiente pasa a ser una limpieza local de la pestaña. Cerrar la pestaña activa selecciona su pestaña vecina; cerrar la última pestaña devuelve el foco a **Nueva pestaña SSH**. Los números de las pestañas permanecen estables cuando se elimina otra pestaña.

## Comentarios de conexión y cierre {#connection-and-closure-feedback}

**Nueva pestaña SSH** crea una pestaña pendiente de inmediato. Indica el nodo y la identidad SSH, muestra el tiempo de espera transcurrido y permanece receptiva mientras el demonio abre el shell. No hay porcentajes inventados ni etapas ficticias de negociación. Cambiar a otra pestaña mantiene esa selección cuando se completa la nueva conexión. Las solicitudes duplicadas de apertura se bloquean hasta que el intento finaliza.

Una conexión rechazada muestra el motivo en su pestaña y ofrece **Reintentar conexión**. Un vencimiento del tiempo de espera de transporte muestra en cambio **sin confirmar**: la operación remota puede haberse ejecutado de todos modos. Los shells desvinculados están sujetos al tiempo de espera por desconexión del cliente del demonio; una solicitud fallida del navegador no es prueba de cierre. El descubrimiento fallido de nodos o políticas tiene un reintento independiente y no deja un estado de carga permanente.

Los paneles cerrados conservan su historial de desplazamiento, el motivo de salida y el código de salida cuando están disponibles. Tras un fallo de lectura/escritura, la entrada se detiene de inmediato y la Console solicita el cierre. La sesión se muestra como **Estado desconocido** hasta que se confirma ese cierre. Un cierre manual fallido conserva la pestaña y el diálogo de confirmación, con un motivo visible y la opción de reintentar. Un cierre exitoso elimina la pestaña. El modo de entrada de solo lectura no anula una sesión cerrada ni una conexión no disponible.

## Verifique el host antes de conectarse {#verify-the-host-before-connecting}

1. Registre un nodo con su nombre de host SSH, puerto, usuario y credencial usando los [comandos de nodo](./cli.md#nodes-infrastructure-machines).
2. Abra **Acciones del espacio de trabajo** (los puntos suspensivos junto al selector de nodos) y luego seleccione **Verificar clave de host**. El demonio observa la clave del servidor en una negociación que no autentica.
3. Compare la huella SHA256 con una fuente confiable independiente, como la consola de aprovisionamiento del host. Para un host OpenSSH, un administrador puede ejecutar:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Ingrese la huella verificada para guardar la confianza y luego seleccione **Nueva pestaña SSH**.

Una huella observada no es prueba de la identidad del host. La verificación no debe consistir en copiar una clave desde la misma conexión de red no confiable. El reemplazo de una clave fijada utiliza la clave fijada anterior como condición de comparación e intercambio (compare-and-swap) y cierra las sesiones de ese nodo. Una clave fijada se aplica al host, puerto y nombre de usuario registrados; cambiar ese destino requiere volver a realizar la verificación.

La misma huella registrada protege los comandos automatizados, las cargas de archivos y los túneles de malla. Para un destino de automatización sin clave fijada, Xec puede usar una entrada `known_hosts` confiable existente en el controlador. Las sesiones interactivas requieren una clave fijada de registro verificada. Un stack que seleccione una cuenta SSH o un puerto diferente debe proporcionar sus propias credenciales.

Al reemplazar un host, puerto SSH o cuenta registrados, proporcione o borre explícitamente sus credenciales en la misma actualización. Si falla el guardado de las nuevas credenciales, el registro de reemplazo permanece sin credenciales activas. Reintente la actualización en ese registro y verifique la huella de su host antes de usarlo. Un comando remoto ya enviado aún puede finalizar después de un cambio de confianza.

Las claves fijadas se almacenan en el almacén de estado SQLite del demonio. Abrir un terminal requiere una coincidencia exacta de la clave fijada antes de la autenticación. El sondeo de claves de host y la apertura del terminal utilizan el ciclo de vida acotado de conexión y solicitud de shell de Xec. Los grupos de adaptadores SSH mantienen separadas las distintas políticas de claves de host y las preservan durante la reconexión.

## Flujo de trabajo equivalente en la CLI {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

El selector de nodos acepta un nombre o ID registrado. `Ctrl+]` cierra el terminal de la CLI y restablece la configuración local del terminal. **Copiar comando CLI** en la Console genera el mismo comando de nodo.

El listado y el cierre de terminales están limitados a la identidad del propietario que realiza la llamada. Las sesiones locales de la CLI pertenecen a la identidad local del demonio autorizada por el sistema operativo; las sesiones del navegador pertenecen a la cuenta humana y a su sesión autenticada específica. Otro inicio de sesión en el navegador, incluso para la misma cuenta, no puede leer ni controlar un terminal existente.

## Duración y límites de la sesión {#session-lifetime-and-limits}

| Configuración | Valor predeterminado |
| --- | --- |
| Habilitado | `true` en un maestro |
| Sesiones activas en todo el demonio | 32 |
| Sesiones activas por propietario | 8 |
| Inactividad sin entrada | 15 minutos |
| Duración máxima absoluta | 8 horas |
| Sin lecturas de salida desde el cliente | 90 segundos |
| Salida retenida en el servidor por sesión | 256 KiB |
| Lectura máxima de salida | 64 KiB |
| Entrada máxima por RPC | 8 KiB |
| Retención de sesiones cerradas | 60 segundos |

Configure la política en la configuración del demonio:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Los recuentos deben ser enteros positivos; los límites superiores admitidos son 128 en todo el demonio y 32 por propietario. `enabled: false` deshabilita la creación de terminales. Compile y reinicie el demonio para aplicar nuevo código de backend o configuración de inicio; una recompilación del frontend por sí sola no registra nuevos servicios RPC.

La salida viaja como bytes en base64 con un cursor de bytes absoluto, preservando los límites UTF-8 y los protocolos de terminal. Un lector lento recibe un recuento explícito de bytes descartados. `hasMore` permite al cliente vaciar la salida retenida después de que se cierra un shell. La entrada se secuencia y deduplica; un fallo de escritura ambiguo cierra la sesión en lugar de volver a reproducir un comando.

Cerrar una sesión es idempotente después de que expira su estado retenido en el servidor, por lo que una pestaña antigua aún puede eliminarse. Esta operación sigue requiriendo autoridad de administrador vigente. Una sesión activa perteneciente a otro inicio de sesión permanece inaccesible.

## Autorización y auditoría {#authorization-and-audit}

SSH requiere el rol de administrador y una sesión humana vigente, o la identidad local confiable del socket Unix. Un `service_role` de máquina no puede abrir un terminal interactivo. El demonio vuelve a comprobar la autorización y la propiedad en cada método; su barrido cada dos segundos también cierra las sesiones revocadas, los destinos eliminados y los shells expirados.

La confianza en el host y la apertura de terminales requieren una escritura de auditoría antes de continuar. La auditoría registra la identidad del destino, la propiedad y los eventos del ciclo de vida. Deliberadamente no registra comandos, salida del terminal, contraseñas ni material de claves. Use **Auditoría** o `omnitron audit --resource terminal`. Una auditoría de la duración de la sesión no es una transcripción del shell.

Use HTTPS fuera de loopback. xterm.js se ejecuta sin apertura automática de URL ni escrituras en el portapapeles mediante OSC 52. Pegar múltiples líneas o caracteres de control requiere revisión. **Solo lectura** desactiva la entrada para ese panel; es un control local de usabilidad, no un permiso independiente del servidor. El shell remoto sigue teniendo todos los derechos del sistema operativo del usuario SSH registrado.

## Qué persiste {#what-persists}

Las pestañas y su salida sobreviven a la navegación dentro de la Console actual. No sobreviven a una recarga del navegador ni a un reinicio del demonio. Cerrar el navegador finaliza la sesión tras el tiempo de espera por desconexión. No se reproduce ningún comando automáticamente ni se vuelve a adjuntar ningún shell de forma automática. Utilice un multiplexor de terminal remoto cuando la carga de trabajo deba sobrevivir a una conexión.

Este espacio de trabajo proporciona shells PTY interactivos. La transferencia de archivos, la configuración de hosts de salto (jump-host), el reenvío de agente SSH, las sesiones compartidas y la grabación duradera de sesiones no están expuestos aquí. Requieren un diseño independiente de permisos y ciclo de vida antes de añadirse.

Consulte [Acceso a la Console](./access.md), la [guía de seguridad de Xterm](https://xtermjs.org/docs/guides/security/) y la [inspección de huellas de OpenSSH](https://man.openbsd.org/ssh-keygen.1).
