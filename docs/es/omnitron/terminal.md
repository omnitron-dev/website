---
id: "es/omnitron/terminal"
slug: "/es/docs/omnitron/terminal"
title: "Espacio de trabajo SSH"
description: "Múltiples pestañas SSH a través de Xec, con claves de host fijadas, autorización en vivo y sesiones acotadas compartidas con la CLI."
locale: "es"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# Espacio de trabajo SSH {#ssh-workspace}

Abra **SSH workspace** desde la barra lateral o **SSH** en un nodo registrado. Cada pestaña crea un shell interactivo independiente usando la identidad SSH configurada para ese nodo. El espacio de trabajo admite vista dividida, búsqueda en la terminal, controles de fuente, copia de selección, un modo local de solo lectura y revisión antes de pegar saltos de línea o caracteres de control.

El servicio se ejecuta en un maestro con autenticación y auditoría respaldadas por PostgreSQL. El demonio posee la conexión SSH. Las credenciales permanecen en el servidor. El navegador renderiza la terminal mediante xterm.js cargado de forma diferida; la CLI utiliza el mismo servicio RPC `OmnitronTerminal`. Xec gestiona la autenticación SSH, el transporte del protocolo y el ciclo de vida del canal.

## Límite de integración {#integration-boundary}

La CLI publicada de Omnitron utiliza `SSHClient` de Xec desde `@xec-sh/ssh`. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json) declara `^0.13.10` tanto para el paquete SSH como para el paquete principal de Xec. La [lista de verificación de lanzamiento](./release-readiness.md) explica cómo calificar una actualización del entorno de ejecución antes de activarla en un controlador.

El controlador de la terminal utiliza la sonda de clave de host y las API `connect` y `requestShell` del cliente compartido. Su referencia de conexión expone eventos del ciclo de vida; la ejecución de transporte sin procesar permanece privada. Los contratos de canal SSH y SFTP pertenecen a `@xec-sh/ssh`. Omnitron gestiona la autorización de sesión, la selección de destino, el tamaño de PTY, la secuenciación de entrada y la retención de salida. No añade un segundo cliente de protocolo ni duplica la autenticación y el ciclo de vida de solicitudes de Xec.

Los comandos automatizados y las cargas utilizan el adaptador de ejecución de Xec Core. Las cargas masivas cuentan con un motor separado para que el cierre de una transferencia no pueda cerrar las conexiones de control. Los túneles de malla mantienen concesiones en el grupo del paquete SSH: los límites de inactividad o de vida útil no pueden cerrar una conexión con una concesión activa. Una vez que se cierra el último túnel, se reanuda la recuperación normal. Un cierre fallido del túnel se devuelve a su propietario; no se informa como una limpieza exitosa. Las sesiones de terminal interactivas mantienen sus propios límites de sesión que se detallan a continuación, en lugar de heredar la política de inactividad de un grupo de automatización.

## Trabajo con pestañas {#working-with-tabs}

La ruta de navegación identifica el espacio de trabajo sin duplicar el título de la página. El selector de nodos y **New SSH tab** permanecen visibles; **Workspace actions** contiene la verificación de clave de host, el comando CLI equivalente y el registro de auditoría.

El control de diseño muestra **1 pane** de forma predeterminada: solo se visualiza la pestaña seleccionada. Seleccionar **2 panes** habilita explícitamente la vista dividida, mostrando la pestaña seleccionada y otra sesión abierta. Cada panel está etiquetado con el nombre estable de su pestaña. El espacio de trabajo reparte el espacio disponible entre las dos sesiones: lado a lado cuando el área de contenido tiene al menos 960 px de ancho, o apiladas en caso contrario. Ambos paneles permanecen dentro de la ventana. Al cerrar pestañas hasta quedar con una sola, el diseño se restablece a un panel. El historial de desplazamiento se desplaza dentro de cada terminal, y cambiar el tamaño de la ventana o de la barra lateral actualiza las dimensiones del PTY remoto. Las pestañas permanecen conectadas al seguir la navegación de Console, incluidas las rutas de navegación.

Cada panel expone el modo de entrada, la búsqueda y un menú **Terminal actions**. **READ** deshabilita la entrada local por teclado y pegado; no cambia los permisos de la cuenta remota. La búsqueda se abre con la lupa o con **Ctrl/⌘ + Shift + F**. Use **Enter** para la siguiente coincidencia, **Shift + Enter** para la coincidencia anterior y **Escape** para volver al shell. El menú de acciones ofrece copiar selección y tamaños de texto de 10 a 24 px, con un restablecimiento a 14 px. Cada pestaña tiene su propio botón de cierre. **Delete** sobre una pestaña enfocada solicita la misma acción. Una sesión en ejecución requiere confirmación nombrando su destino, incluso cuando su pestaña está inactiva. Una sesión ya reportada como cerrada se elimina localmente sin otra confirmación ni llamada RPC. Si el shell finaliza mientras la confirmación está abierta, la acción pendiente pasa a ser una limpieza local de la pestaña. Cerrar la pestaña activa selecciona su pestaña vecina; cerrar la última pestaña devuelve el foco a **New SSH tab**. Los números de las pestañas permanecen estables cuando se elimina otra pestaña.

## Información de conexión y cierre {#connection-and-closure-feedback}

**New SSH tab** crea una pestaña pendiente de inmediato. Indica el nodo y la identidad SSH, muestra el tiempo de espera transcurrido y sigue respondiendo mientras el demonio abre el shell. No hay porcentajes inventados ni etapas ficticias de negociación. Cambiar a otra pestaña conserva esa selección cuando se completa la nueva conexión. Las solicitudes de apertura duplicadas se bloquean hasta que el intento finaliza.

Una conexión rechazada muestra el motivo en su pestaña y ofrece **Retry connection**. Un vencimiento del tiempo límite de transporte muestra en su lugar **unconfirmed**: es posible que la operación remota aún haya ocurrido. Los shells sin adjuntar están sujetos al tiempo de espera de desconexión del cliente del demonio; una solicitud fallida del navegador no es prueba de cierre. El descubrimiento fallido de nodos o políticas tiene un reintento independiente y no deja un estado de carga permanente.

Los paneles cerrados conservan su historial de desplazamiento, motivo de salida y código de salida cuando están disponibles. Tras un fallo de lectura/escritura, la entrada se detiene de inmediato y Console solicita el cierre. La sesión se muestra como **State unknown** hasta que se confirma dicho cierre. Un cierre manual fallido mantiene la pestaña y el diálogo de confirmación, con un motivo visible y opción de reintento. Un cierre exitoso elimina la pestaña. El modo de entrada de solo lectura no anula una sesión cerrada ni una conexión no disponible.

## Verificar el host antes de conectarse {#verify-the-host-before-connecting}

1. Registre un nodo con su nombre de host SSH, puerto, usuario y credencial mediante los [comandos de nodos](./cli.md#nodes-infrastructure-machines).
2. Abra **Workspace actions** (los puntos suspensivos junto al selector de nodos) y luego seleccione **Verify host key**. El demonio observa la clave del servidor en una negociación que no autentica.
3. Compare la huella SHA256 con una fuente de confianza independiente, como la consola de aprovisionamiento del host. Para un host OpenSSH, un administrador puede ejecutar:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Ingrese la huella verificada para guardar la confianza y luego seleccione **New SSH tab**.

Una huella observada no constituye prueba de la identidad del host. La verificación no debe consistir en copiar una clave desde la misma conexión de red no confiable. El reemplazo del fijado utiliza el fijado anterior como condición de comparación e intercambio (compare-and-swap) y cierra las sesiones de ese nodo. Un fijado se aplica al host, puerto y nombre de usuario registrados; cambiar ese destino requiere volver a verificar.

La misma huella registrada protege los comandos automatizados, las cargas de archivos y el tunelado de malla. Para un destino de automatización sin fijado, Xec puede usar una entrada confiable existente en `known_hosts` en el controlador. Las sesiones interactivas requieren un fijado de registro verificado. Una pila que seleccione una cuenta SSH o un puerto diferente debe proporcionar sus propias credenciales.

Al reemplazar un host, puerto SSH o cuenta registrados, proporcione o borre explícitamente sus credenciales en la misma actualización. Si falla el guardado de las nuevas credenciales, el registro de reemplazo queda sin credenciales activas. Reintente la actualización en ese registro y verifique la huella del host antes de usarlo. Un comando remoto ya despachado aún puede finalizar después de un cambio de confianza.

Los fijados se almacenan en el almacén de estado SQLite del demonio. Abrir una terminal requiere una coincidencia exacta del fijado antes de la autenticación. El sondeo de claves de host y la apertura de terminales utilizan el ciclo de vida acotado de conexión y solicitud de shell de Xec. Los grupos de adaptadores SSH mantienen separadas las distintas políticas de claves de host y las preservan durante la reconexión.

## Flujo de trabajo CLI equivalente {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

El selector de nodos acepta un nombre o ID registrado. `Ctrl+]` cierra la terminal de la CLI y restaura la configuración de la terminal local. **Copy CLI command** en Console genera el mismo comando de nodo.

La enumeración y el cierre de terminales se limitan a la identidad del propietario que realiza la llamada. Las sesiones locales de la CLI pertenecen a la identidad del demonio local autorizada por el sistema operativo; las sesiones del navegador pertenecen a la cuenta humana y a su sesión autenticada específica. Otro inicio de sesión en el navegador, incluso para la misma cuenta, no puede leer ni controlar una terminal existente.

## Tiempo de vida y límites de sesión {#session-lifetime-and-limits}

| Configuración | Valor predeterminado |
| --- | --- |
| Habilitado | `true` en un maestro |
| Sesiones activas en todo el demonio | 32 |
| Sesiones activas por propietario | 8 |
| Inactividad sin entrada | 15 minutos |
| Tiempo de vida absoluto | 8 horas |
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

Los recuentos deben ser enteros positivos; los límites superiores admitidos son 128 para todo el demonio y 32 por propietario. `enabled: false` deshabilita la creación de terminales. Compile y reinicie el demonio para aplicar nuevo código de backend o configuración de inicio; una recompilación del frontend por sí sola no registra nuevos servicios RPC.

La salida viaja como bytes base64 con un cursor de bytes absoluto, preservando los límites UTF-8 y los protocolos de terminal. Un lector lento recibe un recuento explícito de bytes descartados. `hasMore` permite al cliente vaciar la salida retenida después de que se cierra un shell. La entrada se secuencia y desduplica; un fallo de escritura ambiguo cierra la sesión en lugar de volver a ejecutar un comando.

Cerrar una sesión es idempotente después de que expira su estado retenido en el servidor, por lo que una pestaña antigua aún puede eliminarse. Esta operación sigue requiriendo autoridad de administrador vigente. Una sesión activa perteneciente a otro inicio de sesión sigue siendo inaccesible.

## Autorización y auditoría {#authorization-and-audit}

SSH requiere el rol de administrador y una sesión humana vigente, o la identidad local confiable del socket Unix. Un `service_role` de máquina no puede abrir una terminal interactiva. El demonio vuelve a verificar la autorización y la propiedad en cada método; su barrido cada dos segundos también cierra sesiones revocadas, destinos eliminados y shells expirados.

La confianza del host y la apertura de terminales requieren una escritura de auditoría antes de continuar. La auditoría registra la identidad del destino, la propiedad y los eventos del ciclo de vida. Deliberadamente no registra comandos, salida de terminal, contraseñas ni material de claves. Use **Audit** o `omnitron audit --resource terminal`. Una auditoría del tiempo de vida de la sesión no es una transcripción del shell.

Use HTTPS fuera de loopback. xterm.js se ejecuta sin apertura automática de URL ni escrituras en el portapapeles mediante OSC 52. El pegado multilínea o con caracteres de control requiere revisión. **Read only** deshabilita la entrada para ese panel; es un control local de usabilidad, no un permiso independiente del servidor. El shell remoto sigue teniendo todos los derechos del sistema operativo del usuario SSH registrado.

## Qué persiste {#what-persists}

Las pestañas y su salida sobreviven a la navegación dentro de la instancia actual de Console. No sobreviven a una recarga del navegador ni a un reinicio del demonio. Cerrar el navegador finaliza la sesión tras el tiempo de espera de desconexión. No se vuelve a ejecutar ningún comando automáticamente ni se vuelve a adjuntar ningún shell de forma automática. Use un multiplexor de terminal remoto cuando la carga de trabajo deba sobrevivir a una conexión.

Este espacio de trabajo proporciona shells PTY interactivos. La transferencia de archivos, la configuración de hosts de salto, el reenvío de agente SSH, las sesiones compartidas y la grabación duradera de sesiones no se exponen aquí. Requieren un diseño independiente de permisos y ciclo de vida antes de añadirse.

Consulte [Acceso a Console](./access.md), [Guía de seguridad de Xterm](https://xtermjs.org/docs/guides/security/) e [Inspección de huellas de OpenSSH](https://man.openbsd.org/ssh-keygen.1).
